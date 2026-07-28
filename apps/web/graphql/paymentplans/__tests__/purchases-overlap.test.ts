/**
 * @jest-environment node
 *
 * Bug #8 — user.purchases perdia a entrada do curso quando o usuário tinha
 * acesso ao MESMO curso por duas vias (ex: assinatura Leigos + assinatura Pro,
 * ou assinatura + compra avulsa). O `$pull` era feito por courseId sem checar
 * se sobrou outra Membership ACTIVE concedendo o curso.
 *
 * Pré-requisito do PRD pro-tier (US-001). Ver docs/claude/custom-fixes.md.
 */

import mongoose from "mongoose";
import { Constants } from "@courselit/common-models";
import MembershipModel from "@models/Membership";
import UserModel from "@models/User";
import ActivityModel from "@models/Activity";
import {
    deleteMembershipsActivatedViaPaymentPlan,
    syncMembersWithPlanChanges,
} from "../logic";

const { MembershipEntityType, MembershipStatus } = Constants;

const domain = new mongoose.Types.ObjectId();
const userId = "user-overlap-1";

const PLAN_LEIGOS = "plan-leigos";
const PLAN_PRO = "plan-pro";
const PLAN_AVULSO = "plan-avulso";

const COURSE_PROSTATA = "course-prostata";
const COURSE_LAY = "course-lay-1";

// nanoid é mockado nos testes (retorna undefined), então todo campo com
// `default: generateUniqueId` precisa ser informado explicitamente —
// `membershipId` é unique e colidiria entre fixtures.
let idCounter = 0;
const nextId = (prefix: string) => `${prefix}-${++idCounter}`;

async function createUserWithPurchases(courseIds: string[]) {
    return UserModel.create({
        domain,
        userId,
        email: `${userId}@example.com`,
        unsubscribeToken: nextId("unsub"),
        purchases: courseIds.map((courseId) => ({
            courseId,
            completedLessons: [`${courseId}-lesson-1`],
        })),
    });
}

async function createCourseMembership({
    entityId,
    paymentPlanId,
    isIncludedInPlan = true,
    status = MembershipStatus.ACTIVE,
}: {
    entityId: string;
    paymentPlanId: string;
    isIncludedInPlan?: boolean;
    status?: string;
}) {
    return MembershipModel.create({
        domain,
        userId,
        membershipId: nextId("mbr"),
        sessionId: nextId("sess"),
        entityId,
        entityType: MembershipEntityType.COURSE,
        paymentPlanId,
        isIncludedInPlan,
        status,
    });
}

async function purchasedCourseIds(): Promise<string[]> {
    const user: any = await UserModel.findOne({ domain, userId });
    return user.purchases.map((p: any) => p.courseId);
}

// Limpeza escopada por `domain` (e não `deleteMany({})`): defesa em profundidade
// contra vazamento entre suítes. O isolamento primário é o banco por arquivo de
// teste em `setupTests.server.ts` — ver Bug #8 em docs/claude/custom-fixes.md.
afterEach(async () => {
    await MembershipModel.deleteMany({ domain });
    await UserModel.deleteMany({ domain });
    await ActivityModel.deleteMany({ domain });
});

describe("deleteMembershipsActivatedViaPaymentPlan — sobreposição de acesso", () => {
    it("mantém a entrada em user.purchases quando outra Membership ativa ainda concede o curso", async () => {
        await createUserWithPurchases([COURSE_PROSTATA]);

        // Acesso via assinatura Leigos (o que está sendo cancelado)
        await createCourseMembership({
            entityId: COURSE_PROSTATA,
            paymentPlanId: PLAN_LEIGOS,
        });
        // Acesso via assinatura Pro (deve sobreviver)
        await createCourseMembership({
            entityId: COURSE_PROSTATA,
            paymentPlanId: PLAN_PRO,
        });

        await deleteMembershipsActivatedViaPaymentPlan({
            domain,
            userId,
            paymentPlanId: PLAN_LEIGOS,
        });

        const remaining = await MembershipModel.find({ domain, userId });
        expect(remaining).toHaveLength(1);
        expect((remaining[0] as any).paymentPlanId).toBe(PLAN_PRO);
        expect((remaining[0] as any).status).toBe(MembershipStatus.ACTIVE);

        expect(await purchasedCourseIds()).toEqual([COURSE_PROSTATA]);
    });

    it("preserva compra avulsa (isIncludedInPlan: false) ao cancelar a assinatura", async () => {
        await createUserWithPurchases([COURSE_PROSTATA]);

        await createCourseMembership({
            entityId: COURSE_PROSTATA,
            paymentPlanId: PLAN_LEIGOS,
        });
        await createCourseMembership({
            entityId: COURSE_PROSTATA,
            paymentPlanId: PLAN_AVULSO,
            isIncludedInPlan: false,
        });

        await deleteMembershipsActivatedViaPaymentPlan({
            domain,
            userId,
            paymentPlanId: PLAN_LEIGOS,
        });

        const remaining = await MembershipModel.find({ domain, userId });
        expect(remaining).toHaveLength(1);
        expect((remaining[0] as any).paymentPlanId).toBe(PLAN_AVULSO);
        expect(await purchasedCourseIds()).toEqual([COURSE_PROSTATA]);
    });

    it("remove a entrada de user.purchases quando existe apenas uma Membership (comportamento original)", async () => {
        await createUserWithPurchases([COURSE_PROSTATA]);

        await createCourseMembership({
            entityId: COURSE_PROSTATA,
            paymentPlanId: PLAN_LEIGOS,
        });

        await deleteMembershipsActivatedViaPaymentPlan({
            domain,
            userId,
            paymentPlanId: PLAN_LEIGOS,
        });

        expect(await MembershipModel.find({ domain, userId })).toHaveLength(0);
        expect(await purchasedCourseIds()).toEqual([]);
    });

    it("não conta Membership não-ativa como acesso sobrevivente", async () => {
        await createUserWithPurchases([COURSE_PROSTATA]);

        await createCourseMembership({
            entityId: COURSE_PROSTATA,
            paymentPlanId: PLAN_LEIGOS,
        });
        // Assinatura Pro expirada — não deve segurar o acesso
        await createCourseMembership({
            entityId: COURSE_PROSTATA,
            paymentPlanId: PLAN_PRO,
            status: MembershipStatus.EXPIRED,
        });

        await deleteMembershipsActivatedViaPaymentPlan({
            domain,
            userId,
            paymentPlanId: PLAN_LEIGOS,
        });

        expect(await purchasedCourseIds()).toEqual([]);
    });

    it("remove só os cursos sem outra via de acesso quando o plano tem vários cursos", async () => {
        await createUserWithPurchases([COURSE_PROSTATA, COURSE_LAY]);

        await createCourseMembership({
            entityId: COURSE_PROSTATA,
            paymentPlanId: PLAN_LEIGOS,
        });
        await createCourseMembership({
            entityId: COURSE_LAY,
            paymentPlanId: PLAN_LEIGOS,
        });
        // só o de próstata tem uma segunda via
        await createCourseMembership({
            entityId: COURSE_PROSTATA,
            paymentPlanId: PLAN_PRO,
        });

        await deleteMembershipsActivatedViaPaymentPlan({
            domain,
            userId,
            paymentPlanId: PLAN_LEIGOS,
        });

        expect(await purchasedCourseIds()).toEqual([COURSE_PROSTATA]);
    });

    it("preserva completedLessons do curso que sobrevive", async () => {
        await createUserWithPurchases([COURSE_PROSTATA]);

        await createCourseMembership({
            entityId: COURSE_PROSTATA,
            paymentPlanId: PLAN_LEIGOS,
        });
        await createCourseMembership({
            entityId: COURSE_PROSTATA,
            paymentPlanId: PLAN_PRO,
        });

        await deleteMembershipsActivatedViaPaymentPlan({
            domain,
            userId,
            paymentPlanId: PLAN_LEIGOS,
        });

        const user: any = await UserModel.findOne({ domain, userId });
        expect(user.purchases[0].completedLessons).toEqual([
            `${COURSE_PROSTATA}-lesson-1`,
        ]);
    });
});

describe("syncMembersWithPlanChanges — remoção de curso do plano", () => {
    const paymentPlan: any = { planId: PLAN_LEIGOS };

    async function createCommunityMembership(paymentPlanId: string) {
        return MembershipModel.create({
            domain,
            userId,
            membershipId: nextId("mbr"),
            sessionId: nextId("sess"),
            entityId: "community-leigos",
            entityType: MembershipEntityType.COMMUNITY,
            paymentPlanId,
            status: MembershipStatus.ACTIVE,
        });
    }

    it("mantém user.purchases quando o assinante também tem o curso pelo plano Pro", async () => {
        await createUserWithPurchases([COURSE_PROSTATA]);
        await createCommunityMembership(PLAN_LEIGOS);

        await createCourseMembership({
            entityId: COURSE_PROSTATA,
            paymentPlanId: PLAN_LEIGOS,
        });
        await createCourseMembership({
            entityId: COURSE_PROSTATA,
            paymentPlanId: PLAN_PRO,
        });

        await syncMembersWithPlanChanges({
            domain,
            paymentPlan,
            addedCourses: [],
            removedCourses: [COURSE_PROSTATA],
        });

        const courseMemberships = await MembershipModel.find({
            domain,
            userId,
            entityType: MembershipEntityType.COURSE,
        });
        expect(courseMemberships).toHaveLength(1);
        expect((courseMemberships[0] as any).paymentPlanId).toBe(PLAN_PRO);

        expect(await purchasedCourseIds()).toEqual([COURSE_PROSTATA]);
    });

    it("remove user.purchases do assinante que só tinha o curso pelo plano alterado", async () => {
        await createUserWithPurchases([COURSE_PROSTATA]);
        await createCommunityMembership(PLAN_LEIGOS);

        await createCourseMembership({
            entityId: COURSE_PROSTATA,
            paymentPlanId: PLAN_LEIGOS,
        });

        await syncMembersWithPlanChanges({
            domain,
            paymentPlan,
            addedCourses: [],
            removedCourses: [COURSE_PROSTATA],
        });

        expect(
            await MembershipModel.find({
                domain,
                userId,
                entityType: MembershipEntityType.COURSE,
            }),
        ).toHaveLength(0);
        expect(await purchasedCourseIds()).toEqual([]);
    });

    it("preserva compra avulsa do curso migrado (US-009)", async () => {
        await createUserWithPurchases([COURSE_PROSTATA]);
        await createCommunityMembership(PLAN_LEIGOS);

        await createCourseMembership({
            entityId: COURSE_PROSTATA,
            paymentPlanId: PLAN_LEIGOS,
        });
        await createCourseMembership({
            entityId: COURSE_PROSTATA,
            paymentPlanId: PLAN_AVULSO,
            isIncludedInPlan: false,
        });

        await syncMembersWithPlanChanges({
            domain,
            paymentPlan,
            addedCourses: [],
            removedCourses: [COURSE_PROSTATA],
        });

        const surviving = await MembershipModel.find({
            domain,
            userId,
            entityType: MembershipEntityType.COURSE,
        });
        expect(surviving).toHaveLength(1);
        expect((surviving[0] as any).isIncludedInPlan).toBe(false);
        expect(await purchasedCourseIds()).toEqual([COURSE_PROSTATA]);
    });

    it("preserva completedLessons mesmo quando o acesso é revogado", async () => {
        // Progresso fica em user.purchases; se o usuário reassinar no Pro,
        // continua de onde parou. Aqui garantimos que o curso NÃO removido
        // mantém o progresso intacto.
        await createUserWithPurchases([COURSE_PROSTATA, COURSE_LAY]);
        await createCommunityMembership(PLAN_LEIGOS);

        await createCourseMembership({
            entityId: COURSE_PROSTATA,
            paymentPlanId: PLAN_LEIGOS,
        });
        await createCourseMembership({
            entityId: COURSE_LAY,
            paymentPlanId: PLAN_LEIGOS,
        });

        await syncMembersWithPlanChanges({
            domain,
            paymentPlan,
            addedCourses: [],
            removedCourses: [COURSE_PROSTATA],
        });

        const user: any = await UserModel.findOne({ domain, userId });
        expect(user.purchases.map((p: any) => p.courseId)).toEqual([
            COURSE_LAY,
        ]);
        expect(user.purchases[0].completedLessons).toEqual([
            `${COURSE_LAY}-lesson-1`,
        ]);
    });

    it("não faz nada quando não há assinante ativo no plano", async () => {
        await createUserWithPurchases([COURSE_PROSTATA]);
        await createCourseMembership({
            entityId: COURSE_PROSTATA,
            paymentPlanId: PLAN_LEIGOS,
        });

        await syncMembersWithPlanChanges({
            domain,
            paymentPlan,
            addedCourses: [],
            removedCourses: [COURSE_PROSTATA],
        });

        // sem membership de comunidade ativa, a função retorna cedo
        expect(await purchasedCourseIds()).toEqual([COURSE_PROSTATA]);
    });
});
