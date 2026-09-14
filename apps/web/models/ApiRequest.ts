import { Domain } from "./Domain";
import { NextApiRequest } from "next";
import type { InternalUser } from "@courselit/common-logic";

type ApiRequest = NextApiRequest & {
    user?: InternalUser;
    subdomain?: Domain;
};

export default ApiRequest;
