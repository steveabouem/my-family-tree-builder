"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getBloodline = exports.getMemberById = void 0;
const models_1 = require("../models");
const types_1 = require("./types");
const logger_1 = __importDefault(require("../utils/logger"));
const associations_1 = require("../associations");
const sequelize_1 = require("sequelize");
const getMemberById = (payload) => __awaiter(void 0, void 0, void 0, function* () {
    const response = {
        code: 500,
        error: true,
        payload: {
            details: null,
            relation_to_user: null
        }
    };
    try {
        const memberRecord = yield models_1.FamilyMember.findOne({
            where: { id: payload.id },
            include: [
                { model: models_1.FamilyTree, as: associations_1.associationAliases.memberTree, required: false },
            ],
            subQuery: false
        });
        const userFamilyMemberRecords = yield models_1.FamilyMember.findAll({ where: { user_id: payload.requester } });
        const userFamilyMemberIds = userFamilyMemberRecords === null || userFamilyMemberRecords === void 0 ? void 0 : userFamilyMemberRecords.map((r) => (r === null || r === void 0 ? void 0 : r.id) || 0);
        //! TODO: ACR (make it a function even)
        /*check if current user is allowed to view this member. Conditions for that are:
          - they share a tree together AND the visibility is family_only or public
          - the current user created this member: can edit = true
          - the current user created the parent tree  AND the visibility is family_only or public: can edit = true
          - the current user is part of the parent tree  AND the visibility is family_only or public: can edit = true
          - the current user did not create this member, or the parent tree but is part of that parent tree: can edit = false
        */
        const canViewMember = [memberRecord === null || memberRecord === void 0 ? void 0 : memberRecord.created_by_id, memberRecord === null || memberRecord === void 0 ? void 0 : memberRecord.user_id].includes(payload.requester);
        if (canViewMember) {
            /*
              return details on the member:
              - civic info
              - relationship to current user
            */
            const relationshipToCurrentUser = yield models_1.Relationship.findOne({
                where: {
                    [sequelize_1.Op.and]: [
                        {
                            [sequelize_1.Op.or]: [
                                { target_family_member_id: (memberRecord === null || memberRecord === void 0 ? void 0 : memberRecord.id) || 0 },
                                { source_family_member_id: (memberRecord === null || memberRecord === void 0 ? void 0 : memberRecord.id) || 0 },
                            ]
                        },
                        {
                            [sequelize_1.Op.or]: [
                                { target_family_member_id: { [sequelize_1.Op.in]: userFamilyMemberIds } },
                                { source_family_member_id: { [sequelize_1.Op.in]: userFamilyMemberIds } },
                            ]
                        }
                    ]
                }
            });
            logger_1.default.info('Is member related to current user? ', { relationshipToCurrentUser, userFamilyMemberRecords, memberRecord, canViewMember });
            response.code = 200;
            response.error = false;
            response.payload = {
                details: memberRecord,
                relation_to_user: relationshipToCurrentUser,
            };
        }
    }
    catch (e) {
        logger_1.default.error('MEmber unavailable:', { error: e, payload });
    }
    return response;
});
exports.getMemberById = getMemberById;
const getBloodline = (memberId) => __awaiter(void 0, void 0, void 0, function* () {
    const response = { code: 500, error: true, payload: { connections: [], members: [] } };
    try {
        // TODO: investigate why include fails , its simpler and less verbose
        // get mmber record
        const member = yield models_1.FamilyMember.findByPk(memberId);
        if (!member) {
            response.code = 404;
            response.message = 'Invalid data';
            return response;
        }
        // get tree record
        const tree = yield models_1.FamilyTree.findByPk(member.tree_id);
        if (!tree) {
            response.code = 400;
            response.message = 'Invalid data';
            return response;
        }
        const relations = yield models_1.Relationship.findAll({
            where: {
                tree_id: tree.id
            }
        });
        const nonSpouseRelations = relations.filter(r => r.type !== types_1.Kinship.spouse);
        const relationAdjacency = new Map();
        for (const relation of nonSpouseRelations) {
            const sourceRelations = relationAdjacency.get(relation.source_family_member_id) || [];
            sourceRelations.push(relation);
            relationAdjacency.set(relation.source_family_member_id, sourceRelations);
            const targetRelations = relationAdjacency.get(relation.target_family_member_id) || [];
            targetRelations.push(relation);
            relationAdjacency.set(relation.target_family_member_id, targetRelations);
        }
        const queue = [member.id];
        const visitedMemberIds = new Set([member.id]);
        const visitedRelationIds = new Set();
        const bloodlineRelations = [];
        while (queue.length > 0) {
            const currentMemberId = queue.shift();
            const connectedRelations = relationAdjacency.get(currentMemberId) || [];
            for (const relation of connectedRelations) {
                if (!visitedRelationIds.has(relation.id)) {
                    visitedRelationIds.add(relation.id);
                    bloodlineRelations.push(relation);
                }
                const nextMemberId = relation.source_family_member_id === currentMemberId
                    ? relation.target_family_member_id
                    : relation.source_family_member_id;
                if (!visitedMemberIds.has(nextMemberId)) {
                    visitedMemberIds.add(nextMemberId);
                    queue.push(nextMemberId);
                }
            }
        }
        const bloodlineMemberIds = Array.from(visitedMemberIds);
        const bloodlineMembers = yield models_1.FamilyMember.findAll({
            where: { id: { [sequelize_1.Op.in]: bloodlineMemberIds } }
        });
        logger_1.default.info('bloodline relationships and members', { bloodlineMembers, bloodlineRelations });
        response.payload.connections = bloodlineRelations;
        response.payload.members = bloodlineMembers;
        response.code = 200;
        return response;
    }
    catch (e) {
        logger_1.default.error('Failed', { e });
        return response;
    }
});
exports.getBloodline = getBloodline;
// export const savePosition = (payload: {})
