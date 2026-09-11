export function redisConnectionOptions(env: NodeJS.ProcessEnv = process.env) {
    const username = env.REDIS_USERNAME || undefined;
    const password = env.REDIS_PASSWORD || undefined;
    if (username && !password) {
        throw new Error("REDIS_USERNAME requires REDIS_PASSWORD");
    }
    return {
        host: env.REDIS_HOST || "localhost",
        port: +(env.REDIS_PORT || 6379),
        username,
        password,
    };
}

export default redisConnectionOptions();
