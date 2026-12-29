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
exports.deleteAll = exports.deleteTree = exports.updateTree = exports.getTreeById = exports.createTreeV2 = exports.getAllTrees = void 0;
const FamilyTree_1 = __importDefault(require("../models/FamilyTree"));
const types_1 = require("./types");
const logger_1 = __importDefault(require("../utils/logger"));
const models_1 = require("../models");
const types_2 = require("./types");
const db_1 = __importDefault(require("../../db"));
const sequelize_1 = require("sequelize");
const associations_1 = require("../associations");
//#region getAllTrees
const getAllTrees = (id) => __awaiter(void 0, void 0, void 0, function* () {
    let response = { code: 500, error: true, payload: [] };
    let treeList = [];
    try {
        const userRecord = yield models_1.User.findByPk(id);
        logger_1.default.info('Curr user ', { userRecord: userRecord === null || userRecord === void 0 ? void 0 : userRecord.email });
        if (userRecord) {
            treeList = yield FamilyTree_1.default.findAll({
                where: {
                    created_by_id: id
                },
                include: [
                    {
                        model: models_1.User,
                        as: associations_1.associationAliases.treeUser,
                        where: { id },
                        required: false
                    },
                    {
                        model: models_1.Collaborator,
                        as: associations_1.associationAliases.treeCollaborators,
                        where: { user_id: id },
                        required: false
                    },
                    {
                        model: models_1.FamilyMember,
                        as: associations_1.associationAliases.treeMembers,
                        where: {
                            [sequelize_1.Op.or]: [
                                { user_id: id },
                                { email: userRecord.email }
                            ]
                        },
                        required: false
                    }
                ],
                subQuery: false //? avoid dupes
            });
            logger_1.default.info('Trees ', { treeList });
            response.payload = treeList;
            response.code = 200;
            response.error = false;
            response.message = 'Fetched tree successfully.';
        }
    }
    catch (e) {
        response.code = 500;
        logger_1.default.error('Unable to fetch trees ', e);
    }
    response.payload = treeList;
    return response;
});
exports.getAllTrees = getAllTrees;
//#endregion
//#region buildLayoutNodes
const NODE_TYPES = {
    customNode: 'customNode',
    relationNode: 'relationNode',
    generationLayer: 'generationLayer',
    customEdge: 'customEdge',
    spouseEdge: 'spouseEdge',
    siblingEdge: 'siblingEdge',
};
const LAYOUT_OFFSET = {
    treeNodeOffsetX: 125,
    treeNodeOffsetY: 225,
    spouseGapX: 250,
    siblingGapX: 200,
};
function buildLayoutNodes(members, connections, anchorId) {
    var _a, _b, _c, _d;
    const membersMap = new Map(members.map(m => [m.id, m]));
    const rootId = anchorId != null && membersMap.has(anchorId)
        ? anchorId
        : (_b = (_a = members[0]) === null || _a === void 0 ? void 0 : _a.id) !== null && _b !== void 0 ? _b : null;
    if (rootId == null)
        return { nodes: [], edges: [] };
    /**
     * Inverted index of parent relationships: maps each child ID to the set of parent IDs connected to it.
     * Built from Kinship.parent connections where source = parent, target = child.
     * Used to group siblings under shared parents when constructing familyUnits.
     */
    const childToParents = new Map();
    for (const c of connections) {
        if (c.type !== types_2.Kinship.parent)
            continue;
        const parentId = Number(c.source_family_member_id);
        const childId = Number(c.target_family_member_id);
        if (!childToParents.has(childId))
            childToParents.set(childId, new Set());
        childToParents.get(childId).add(parentId);
    }
    /**
     * Groups children by their shared set of parents.
     * Key: sorted parent IDs joined by '-' (e.g. "3-7"), ensuring two parents always produce the same key regardless of discovery order.
     * Value: { parentIds, childIds } — all members of one nuclear family unit, used to place the RelationshipNode and GenerationLayer.
     */
    const familyUnits = new Map();
    /**
     * Groups couples together
     * Key: id for the first spouse found in loop
     * Value: id for their partner
     */
    const couples = new Map();
    for (const [childId, parentSet] of childToParents) {
        const sortedParents = [...parentSet].sort((a, b) => a - b);
        const key = sortedParents.join('-');
        if (!familyUnits.has(key))
            familyUnits.set(key, { parentIds: sortedParents, childIds: [] });
        familyUnits.get(key).childIds.push(childId);
    }
    const coordsMap = new Map();
    const nodes = [];
    /** Tracks how many children have already been placed for a given parent, used to offset each child horizontally so siblings don't overlap. */
    const childrenSlot = new Map();
    /** Tracks how many parents have already been placed for a given child, used to offset each parent horizontally so co-parents don't overlap. */
    const parentsSlot = new Map();
    /** Creates a LayoutNode for the given member at the given position and registers its coordinates in coordsMap. */
    const placeNode = (id, pos) => {
        const m = membersMap.get(id);
        if (!m)
            return;
        coordsMap.set(id, pos);
        nodes.push({ id: String(id), type: NODE_TYPES.customNode, position: pos, data: Object.assign({ label: `${m.first_name} ${m.last_name}` }, m.toJSON()), draggable: true });
    };
    const assign = (neighborId, pos, q) => {
        if (!membersMap.has(neighborId) || coordsMap.has(neighborId))
            return;
        placeNode(neighborId, pos);
        q.push({ id: neighborId, pos });
    };
    placeNode(rootId, { x: 0, y: 0 });
    const queue = [{ id: rootId, pos: { x: 0, y: 0 } }];
    while (queue.length) {
        const { id: cur, pos } = queue.shift();
        for (const c of connections) {
            const src = Number(c.source_family_member_id);
            const tgt = Number(c.target_family_member_id);
            const { treeNodeOffsetY, spouseGapX, siblingGapX } = LAYOUT_OFFSET;
            if (c.type === types_2.Kinship.parent) {
                // src = parent, tgt = child
                if (src === cur) {
                    // Current is a parent; place child below with sibling spacing
                    const slot = (_c = childrenSlot.get(cur)) !== null && _c !== void 0 ? _c : 0;
                    assign(tgt, { x: pos.x + slot * siblingGapX, y: pos.y + treeNodeOffsetY }, queue);
                    childrenSlot.set(cur, slot + 1);
                }
                else if (tgt === cur) {
                    // Current is a child; place parent above
                    const slot = (_d = parentsSlot.get(cur)) !== null && _d !== void 0 ? _d : 0;
                    assign(src, { x: pos.x + slot * spouseGapX, y: pos.y - treeNodeOffsetY }, queue);
                    parentsSlot.set(cur, slot + 1);
                }
            }
            else if (c.type === types_2.Kinship.sibling) {
                if (src === cur)
                    assign(tgt, { x: pos.x + siblingGapX, y: pos.y }, queue);
                else if (tgt === cur)
                    assign(src, { x: pos.x - siblingGapX, y: pos.y }, queue);
            }
            else if (c.type === types_2.Kinship.spouse) {
                if (src === cur) {
                    assign(tgt, { x: pos.x + spouseGapX, y: pos.y }, queue);
                    couples.set(`${src}`, { first: src, second: tgt });
                }
                else if (tgt === cur)
                    assign(src, { x: pos.x - spouseGapX, y: pos.y }, queue);
            }
        }
    }
    // Co-parent alignment: ensure all parents of a family unit share the same Y level
    // and are spread evenly around their average X. Fixes cases where a second parent
    // is discovered from a child node and lands at the wrong Y or the same X as the first.
    for (const [, unit] of familyUnits) {
        const placedParents = unit.parentIds.filter(id => coordsMap.has(id));
        if (placedParents.length < 2)
            continue;
        const positions = placedParents.map(id => coordsMap.get(id));
        const targetY = Math.min(...positions.map(p => p.y));
        const avgX = positions.reduce((s, p) => s + p.x, 0) / positions.length;
        const { spouseGapX } = LAYOUT_OFFSET;
        placedParents.forEach((id, i) => {
            const offset = (i - (placedParents.length - 1) / 2) * spouseGapX;
            const newPos = { x: avgX + offset, y: targetY };
            coordsMap.set(id, newPos);
            const nodeIdx = nodes.findIndex(n => n.id === String(id));
            if (nodeIdx >= 0)
                nodes[nodeIdx].position = newPos;
        });
    }
    let orphanCol = 0;
    for (const m of members) {
        if (coordsMap.has(m.id))
            continue;
        placeNode(m.id, { x: orphanCol++ * 180, y: 80 - LAYOUT_OFFSET.treeNodeOffsetY });
    }
    const edges = [];
    for (const [key, unit] of familyUnits) {
        const parentPositions = unit.parentIds.map(id => coordsMap.get(id)).filter((p) => p != null);
        const childPositions = unit.childIds.map(id => coordsMap.get(id)).filter((p) => p != null);
        if (parentPositions.length === 0 || childPositions.length === 0)
            continue;
        const avg = (arr, k) => arr.reduce((s, p) => s + p[k], 0) / arr.length;
        const parentsAvgX = avg(parentPositions, 'x');
        const parentsAvgY = avg(parentPositions, 'y');
        const childrenAvgX = avg(childPositions, 'x');
        const childrenAvgY = avg(childPositions, 'y');
        const relNodeId = `rel-${key}`;
        const glId = `gl-${key}`;
        const parentMembers = unit.parentIds.map(id => membersMap.get(id)).filter((m) => m != null);
        // RelationshipNode: between parents, at their Y level
        nodes.push({
            id: relNodeId,
            type: NODE_TYPES.relationNode,
            position: { x: parentsAvgX - 50, y: parentsAvgY },
            draggable: true,
            data: {
                label: `Children of ${parentMembers.map(m => m.first_name).join(' and ')}`,
                sources: parentMembers.map(m => ({ id: m.id, first_name: m.first_name, last_name: m.last_name })),
            },
        });
        // GenerationLayer: ~50 units above the children row
        nodes.push({
            id: glId,
            type: NODE_TYPES.generationLayer,
            position: { x: childrenAvgX, y: childrenAvgY - 50 },
            draggable: true,
            data: { label: '', childIds: unit.childIds },
        });
        // Each parent → RelationshipNode (one edge per parent, routed to its own target handle)
        unit.parentIds.forEach(pid => {
            if (!coordsMap.has(pid))
                return;
            edges.push({
                id: `e-parent-rel-${pid}-${key}`,
                source: String(pid),
                target: relNodeId,
                type: NODE_TYPES.customEdge,
                targetHandle: `in-from-${pid}`,
            });
        });
        // RelationshipNode → GenerationLayer
        edges.push({
            id: `e-rel-gl-${key}`,
            source: relNodeId,
            target: glId,
            type: NODE_TYPES.customEdge,
            sourceHandle: 'out-to-gl',
            targetHandle: 'in-from-rel',
        });
        // GenerationLayer → each child (one edge per child, from its own source handle)
        unit.childIds.forEach(cid => {
            if (!coordsMap.has(cid))
                return;
            edges.push({
                id: `e-gl-child-${glId}-${cid}`,
                source: glId,
                target: String(cid),
                type: NODE_TYPES.customEdge,
                sourceHandle: `out-to-child-${cid}`,
            });
        });
    }
    // Spousal edges: direct connection between the two spouses, outside the familyUnits loop
    couples.forEach(({ first, second }) => {
        if (!coordsMap.has(first) || !coordsMap.has(second))
            return;
        edges.push({
            id: `e-spouse-${first}-${second}`,
            source: String(first),
            target: String(second),
            type: NODE_TYPES.spouseEdge,
        });
    });
    return { nodes, edges };
}
//#endregion
//#region createTree
/**
 * used to create a record for each and to build the members array in the new tree instance
 * @param createData : form values for tree and its desired members.
 * @returns FamilyTree
 */
const createTreeV2 = (createData) => __awaiter(void 0, void 0, void 0, function* () {
    const incomingListOfMembers = Object.values(createData.members);
    const response = {
        code: 500,
        error: true,
        payload: { tree: null, members: [], connections: [] }
    };
    let anchorMemberId = null;
    try {
        /** -----------------------------------------------
        *? 1. Create the tree (fast, single insert)
        * -----------------------------------------------
        */
        const selectedAnchor = incomingListOfMembers.find(m => m.is_anchor);
        const newTree = yield FamilyTree_1.default.create(Object.assign(Object.assign({}, createData), { default_anchor_family_member_id: null }))
            .catch((e) => {
            logger_1.default.error('Failed? ', { e });
        });
        if (!(newTree === null || newTree === void 0 ? void 0 : newTree.id)) {
            throw new Error('Tree creation failed');
        }
        response.payload.tree = newTree;
        /** -----------------------------------------------
        *? 2. Preprocess members + relationship mappings (OUTSIDE transaction)
        * -----------------------------------------------
        */
        const relationBuckets = {
            parents: [],
            siblings: [],
            spouses: []
        };
        const memberPayloads = incomingListOfMembers.map(m => {
            var _a, _b, _c;
            // Collect relationship mappings
            if ((_a = m.parents) === null || _a === void 0 ? void 0 : _a.length) {
                logger_1.default.info('Has parents ', { count: m.parents.length });
                relationBuckets.parents.push(...m.parents.map(pid => ({
                    type: types_2.Kinship.parent,
                    tree_id: newTree.id,
                    targetNodeId: m.node_id,
                    sourceNodeId: pid
                })));
            }
            if ((_b = m.siblings) === null || _b === void 0 ? void 0 : _b.length) {
                logger_1.default.info('Has siblings ', { count: m.siblings.length });
                relationBuckets.siblings.push(...m.siblings.map(sid => ({
                    type: types_2.Kinship.sibling,
                    tree_id: newTree.id,
                    sourceNodeId: m.node_id,
                    targetNodeId: sid
                })));
            }
            if ((_c = m.spouses) === null || _c === void 0 ? void 0 : _c.length) {
                logger_1.default.info('Has spouses ', { count: m.spouses.length });
                relationBuckets.spouses.push(...m.spouses.map(sid => ({
                    type: types_2.Kinship.spouse,
                    tree_id: newTree.id,
                    sourceNodeId: m.node_id,
                    targetNodeId: sid
                })));
            }
            logger_1.default.info('Relationship buckets ready for DB injection', { relationBuckets });
            // Build FamilyMember payload
            return {
                tree_id: newTree.id,
                node_id: m.node_id,
                first_name: m.first_name,
                last_name: m.last_name,
                gender: m.gender,
                dob: m.dob,
                email: m.email || null,
                user_id: m.user_id || null,
                verified_by_user: false,
                created_by_id: createData.created_by_id,
                description: (m === null || m === void 0 ? void 0 : m.description) || null,
                deceased: !!(m === null || m === void 0 ? void 0 : m.deceased),
                dod: (m === null || m === void 0 ? void 0 : m.dod) || null,
                visibility: (m === null || m === void 0 ? void 0 : m.visibility) || types_1.MemberVisibility.family_only,
                occupation: (m === null || m === void 0 ? void 0 : m.occupation) || null,
                marital_status: (m === null || m === void 0 ? void 0 : m.marital_status) || null,
                profile_url: (m === null || m === void 0 ? void 0 : m.profile_url) || null
            };
        });
        /** -----------------------------------------------
        *? 3. Transaction: bulk insert members + relationships.
        * -----------------------------------------------
        */
        yield db_1.default.transaction((t) => __awaiter(void 0, void 0, void 0, function* () {
            const membersRecords = yield models_1.FamilyMember.bulkCreate(memberPayloads, {
                transaction: t,
                returning: true
            });
            response.payload.members = membersRecords;
            //? Using Map here for improved performance. 
            //? array.map was used previously, and took over 10 secs to fulfill
            const idMap = new Map(membersRecords.map(m => [m.node_id, m.id]));
            const relationshipPayloads = [];
            const addNodeIdsToRelationshipBuckets = (bucket, type) => {
                for (const r of bucket) {
                    relationshipPayloads.push({
                        tree_id: r.tree_id,
                        source_family_member_id: idMap.get(r.sourceNodeId),
                        target_family_member_id: idMap.get(r.targetNodeId),
                        type
                    });
                }
            };
            addNodeIdsToRelationshipBuckets(relationBuckets.parents, types_2.Kinship.parent);
            addNodeIdsToRelationshipBuckets(relationBuckets.siblings, types_2.Kinship.sibling);
            addNodeIdsToRelationshipBuckets(relationBuckets.spouses, types_2.Kinship.spouse);
            if (relationshipPayloads.length > 0) {
                const relationshipRecords = yield models_1.Relationship.bulkCreate(relationshipPayloads, {
                    transaction: t
                });
                response.payload.connections = relationshipRecords;
            }
            if (selectedAnchor) {
                const anchorId = idMap.get(selectedAnchor.node_id);
                logger_1.default.info("Tree's anchor provided", { anchorId });
                if (anchorId) {
                    yield newTree.update({ default_anchor_family_member_id: anchorId }, { transaction: t });
                    anchorMemberId = anchorId;
                }
            }
            response.code = 200;
            response.error = false;
        }));
        if (response.code === 200) {
            response.payload.layout = buildLayoutNodes(response.payload.members, response.payload.connections, anchorMemberId);
        }
    }
    catch (e) {
        logger_1.default.error('Failed to create tree', { e });
    }
    return response;
});
exports.createTreeV2 = createTreeV2;
//#endregion
//#region getTreeById
const getTreeById = (id) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    let response = { code: 500, error: true, payload: null };
    try {
        if (!Number.isFinite(id) || id <= 0) {
            response.code = 400;
            response.message = 'Invalid tree id';
            return response;
        }
        const tree = yield FamilyTree_1.default.findByPk(id);
        if (!tree) {
            response.code = 404;
            response.message = 'Tree not found';
            return response;
        }
        // transaction with include flag was not returning in time. Using simpler promise all
        const [members, connections, collaborators] = yield Promise.all([
            models_1.FamilyMember.findAll({ where: { tree_id: id } }),
            models_1.Relationship.findAll({ where: { tree_id: id } }),
            models_1.Collaborator.findAll({ where: { tree_id: id } }),
        ]);
        // Make a map of members
        // loop through connections and 
        logger_1.default.info('USER TREE DETAILS', { treeId: id, members: members.length, connections: connections.length });
        const layout = buildLayoutNodes(members, connections, (_a = tree.default_anchor_family_member_id) !== null && _a !== void 0 ? _a : null);
        response.code = 200;
        response.error = false;
        response.message = 'Family tree fetched successfully';
        response.payload = { tree, members, connections, collaborators, layout };
        return response;
    }
    catch (e) {
        logger_1.default.error('! FamilyTree.getOne !', e);
        response.message = 'Internal server error';
        return response;
    }
});
exports.getTreeById = getTreeById;
//#endregion
//#region updateTree
/**
 * ? Receives info on an existing Tree (list of members to update and requesting user),
 * ? updates the selected members' positions, connections and potentially properties. Returns the updated tree info
 * @param updateData: list of existing/new family members. List is not automacially exhaustive,
 * since update will typically be based on either a single member, or a list of new ones.
 * Deletions will be handled separately
 * @returns FamilyTree
 */
const updateTree = (updateData) => __awaiter(void 0, void 0, void 0, function* () {
    let response = { code: 500, error: true, payload: null };
    const { userId, data } = updateData;
    return response;
});
exports.updateTree = updateTree;
//#endregion
/**
 *
 * @param tree : includes list of members as currently stored in db
 * @param userId
 * @param updateData: member and tree updates (including both new and existing members)
 */
//#region updateTreeMembers
// TODO: there are more validations to be done here.
const updateTreeMembers = (tree, userId, updateData) => __awaiter(void 0, void 0, void 0, function* () {
    return null; //includes both new and existing records
    //#endregion
});
//#region DELETE
const deleteTree = (data) => __awaiter(void 0, void 0, void 0, function* () {
    let response = { code: 500, error: true, payload: null };
    try {
        const tree = yield FamilyTree_1.default.findByPk(data.id);
        const user = yield models_1.User.findByPk(data.userId);
        const isAllowed = !!(tree === null || tree === void 0 ? void 0 : tree.dataValues) && tree.dataValues.created_by_id == (user === null || user === void 0 ? void 0 : user.id);
        if (isAllowed) {
            yield tree.update({ active: false });
            response = Object.assign(Object.assign({}, response), { code: 200, error: false });
        }
        else {
            logger_1.default.error('Delete Tree: Invalid delete entries');
        }
    }
    catch (e) {
        logger_1.default.error('Delete tree, ', { e });
    }
    return response;
});
exports.deleteTree = deleteTree;
//#endregion
//#region DELETE ALL
const deleteAll = (payload) => __awaiter(void 0, void 0, void 0, function* () {
    const { list, requester } = payload;
    const t = yield db_1.default.transaction();
    try {
        const records = yield FamilyTree_1.default.findAll({
            where: { id: { [sequelize_1.Op.in]: list } },
            transaction: t,
            lock: t.LOCK.UPDATE
        });
        const isAllowed = !records.some(r => r.created_by_id !== requester);
        if (!isAllowed) {
            yield t.rollback();
            return { code: 400, error: true, payload: null, message: 'Not allowed' };
        }
        yield FamilyTree_1.default.update({ active: false }, {
            where: {
                id: { [sequelize_1.Op.in]: list },
                created_by_id: requester
            },
            transaction: t
        });
        yield t.commit();
        return { code: 200, error: false, payload: null };
    }
    catch (e) {
        yield t.rollback();
        logger_1.default.error('Delete all trees, ', { e });
        return { code: 500, error: true, payload: null };
    }
});
exports.deleteAll = deleteAll;
//#endregion
