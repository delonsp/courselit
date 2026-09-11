// Uses an isolated Redis only. Credentials are a private fixture file, never argv.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { Queue, Worker, QueueEvents } from "bullmq";
import { redisConnectionOptions } from "../src/redis.ts";

const require = createRequire(import.meta.url);
const Redis = createRequire(require.resolve("bullmq"))("ioredis");
const fixture = JSON.parse(
    readFileSync(process.env.PHASE2_REDIS_FIXTURE, "utf8"),
);
assert.equal(fixture.host, "127.0.0.1");
const base = {
    host: fixture.host,
    port: fixture.port,
    retryStrategy: () => null,
    maxRetriesPerRequest: 1,
    enableReadyCheck: false,
    lazyConnect: true,
};

async function rejected(credentials, args, expected) {
    const client = new Redis({ ...base, ...credentials });
    client.on("error", () => {});
    try {
        await assert.rejects(async () => {
            await client.connect();
            await client.call(...args);
        }, expected);
    } finally {
        client.disconnect();
    }
}

if (!fixture.legacy) {
    await rejected({}, ["GET", "bull:mail:test"], /NOAUTH/);
    await rejected(
        {},
        ["AUTH", "queue", "incorrect-test-password"],
        /WRONGPASS/,
    );
    const auth = { username: "queue", password: fixture.password };
    for (const command of [
        ["CONFIG", "GET", "*"],
        ["ACL", "SETUSER", "attacker", "on"],
        ["FLUSHALL"],
        ["SHUTDOWN"],
        ["GET", "outside:secret"],
        ["EVAL", "return redis.call('GET', 'outside:secret')", "0"],
        ["EVAL", "return redis.call('FLUSHALL')", "0"],
        ["PUBLISH", "outside:channel", "test"],
    ]) {
        await rejected(
            auth,
            command,
            /NOPERM|not allowed|no permissions|can't run/i,
        );
    }
}

const connection = redisConnectionOptions({
    REDIS_HOST: fixture.host,
    REDIS_PORT: String(fixture.port),
    ...(fixture.legacy
        ? {}
        : { REDIS_USERNAME: "queue", REDIS_PASSWORD: fixture.password }),
});
for (const name of ["mail", "sequence", "notification", "drip"]) {
    const queue = new Queue(name, { connection });
    const events = new QueueEvents(name, { connection });
    const worker = new Worker(
        name,
        async (job) => {
            if (job.name === "retry" && job.attemptsMade === 1)
                throw new Error("synthetic retry");
            return { completed: job.name };
        },
        { connection },
    );
    const errors = [];
    for (const instance of [queue, events, worker])
        instance.on("error", (err) => errors.push(err.message));
    try {
        await Promise.all([events.waitUntilReady(), worker.waitUntilReady()]);
        const normal = await queue.add("normal", { synthetic: true });
        assert.deepEqual(await normal.waitUntilFinished(events, 15000), {
            completed: "normal",
        });
        const start = Date.now();
        const delayed = await queue.add(
            "delayed",
            { synthetic: true },
            { delay: 400 },
        );
        assert.deepEqual(await delayed.waitUntilFinished(events, 15000), {
            completed: "delayed",
        });
        assert.ok(Date.now() - start >= 350);
        const retry = await queue.add(
            "retry",
            { synthetic: true },
            { attempts: 2, backoff: { type: "fixed", delay: 200 } },
        );
        assert.deepEqual(await retry.waitUntilFinished(events, 15000), {
            completed: "retry",
        });
        assert.equal((await queue.getJob(retry.id)).attemptsMade, 2);
        assert.deepEqual(errors, []);
        console.log(
            `${name}: normal, delayed and retry completed (${fixture.legacy ? "legacy" : "ACL"})`,
        );
    } finally {
        await Promise.all([worker.close(true), events.close(), queue.close()]);
    }
}
console.log("Redis integration passed; no real email or webhook was sent.");
