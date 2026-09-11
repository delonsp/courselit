import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MongoClient } from "mongodb";
import mongoose from "mongoose";

const config = JSON.parse(
    readFileSync(process.env.PHASE2_MONGO_FIXTURE, "utf8"),
);
const clients = [];
async function connect(uri) {
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 3000 });
    clients.push(client);
    await client.connect();
    return client.db(config.database);
}
try {
    await assert.rejects(
        async () =>
            (await connect(config.anonymous)).collection("records").findOne(),
        (error) => error.code === 13,
    );
    await assert.rejects(
        () => connect(config.wrongPassword),
        (error) => error.code === 18,
    );
    for (const uri of config.applications) {
        const db = await connect(uri);
        assert.equal(
            (await db.collection("records").findOne({ _id: "existing" })).value,
            "preserved",
        );
        const id = "crud-" + Math.random();
        await db.collection("records").insertOne({ _id: id, value: "new" });
        await db
            .collection("records")
            .updateOne({ _id: id }, { $set: { value: "updated" } });
        assert.equal(
            (await db.collection("records").findOne({ _id: id })).value,
            "updated",
        );
        await db.collection("records").createIndex({ value: 1 });
        await db.collection("records").deleteOne({ _id: id });
        for (const command of [
            { dropDatabase: 1 },
            { createUser: "attacker", pwd: "test", roles: [] },
            { createRole: "attacker", roles: [], privileges: [] },
        ]) {
            await assert.rejects(
                () => db.command(command),
                (error) => error.code === 13,
            );
        }
        const client = clients.at(-1);
        await assert.rejects(
            () => client.db("other_database").collection("records").findOne(),
            (error) => error.code === 13,
        );
        await assert.rejects(
            () => client.db("admin").command({ shutdown: 1 }),
            (error) => error.code === 13,
        );
    }
    const backup = await connect(config.backup);
    await assert.rejects(
        () => backup.collection("records").insertOne({ test: true }),
        (error) => error.code === 13,
    );
    await assert.rejects(
        () => clients.at(-1).db("admin").command({ usersInfo: 1 }),
        (error) => error.code === 13,
    );
    const restore = await connect(config.restore);
    await assert.rejects(
        () => restore.command({ dropDatabase: 1 }),
        (error) => error.code === 13,
    );
    const connection = await mongoose
        .createConnection(config.applications[0])
        .asPromise();
    try {
        const Record = connection.model(
            "AuthCheck",
            new mongoose.Schema({ value: { type: String, index: true } }),
        );
        await Record.init();
        const doc = await Record.create({ value: "mongoose" });
        assert.equal((await Record.findById(doc._id)).value, "mongoose");
        await Record.deleteOne({ _id: doc._id });
    } finally {
        await connection.close();
    }
    console.log(
        `${config.database}: MongoDB driver + Mongoose CRUD/indexes allowed; anonymous, wrong password, cross-DB and admin operations denied`,
    );
} finally {
    await Promise.all(clients.map((client) => client.close()));
}
