import assert from "node:assert/strict";
import { test } from "node:test";
import { redisConnectionOptions } from "../src/redis.ts";

test("keeps anonymous Redis working during transition", () => {
    const connection = redisConnectionOptions({});
    assert.equal(connection.host, "localhost");
    assert.equal(connection.port, 6379);
    assert.equal(connection.username, undefined);
    assert.equal(connection.password, undefined);
});

test("passes named ACL credentials to every queue connection", () => {
    const connection = redisConnectionOptions({
        REDIS_HOST: "redis-cursos",
        REDIS_PORT: "6380",
        REDIS_USERNAME: "queue",
        REDIS_PASSWORD: "test only @:$ password",
    });
    assert.equal(connection.host, "redis-cursos");
    assert.equal(connection.port, 6380);
    assert.equal(connection.username, "queue");
    assert.equal(connection.password, "test only @:$ password");
});

test("supports legacy password-only authentication", () => {
    const connection = redisConnectionOptions({ REDIS_PASSWORD: "test-only" });
    assert.equal(connection.username, undefined);
    assert.equal(connection.password, "test-only");
});

test("rejects incomplete named-user credentials without exposing secrets", () => {
    assert.throws(
        () => redisConnectionOptions({ REDIS_USERNAME: "queue" }),
        /REDIS_USERNAME requires REDIS_PASSWORD/,
    );
});
