import mongoose from "mongoose";
import { createHash } from "crypto";

// Suppress console.error during tests to reduce noise
const originalError = console.error;
beforeAll(() => {
    console.error = jest.fn();
});

afterAll(() => {
    console.error = originalError;
});

// Ensure MongoDB connection is established.
//
// Cada arquivo de teste conecta num BANCO PRÓPRIO, derivado do caminho do
// arquivo. Motivo: o @shelf/jest-mongodb sobe um único mongod compartilhado
// entre os workers (`useSharedDBForAllJestWorkers` é true por padrão) e as
// suítes usam o docblock `@jest-environment node`, que substitui o environment
// do preset — então `__MONGO_URI__`/`__MONGO_DB_NAME__` não existem aqui e todo
// mundo cai no mesmo banco de `process.env.MONGO_URL`. Sem isolar, um
// `deleteMany({})` de uma suíte apaga as fixtures de outra rodando em paralelo,
// gerando falha intermitente e difícil de diagnosticar.
beforeAll(async () => {
    if (mongoose.connection.readyState === 0) {
        const testPath = expect.getState().testPath || "shared";
        const dbName = `test_${createHash("sha1")
            .update(testPath)
            .digest("hex")
            .slice(0, 16)}`;
        await mongoose.connect(global.__MONGO_URI__ || process.env.MONGO_URL, {
            dbName,
        });
    }
});

afterAll(async () => {
    if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.close();
    }
});
