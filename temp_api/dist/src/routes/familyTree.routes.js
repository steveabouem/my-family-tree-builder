"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const routeHelpers_1 = require("./routeHelpers");
const familyTree_1 = require("../services/familyTree");
const middlewares_1 = require("./middlewares");
const router = (0, express_1.Router)();
// router.get('/index', authCheck, (req: Request<{}, {}, {}, { user: string }>, res: Response) => {
//   sendRouteHandlerResponse<string, FamilyTree[] | null>(req.query.user, getAllTrees, res, 'Get all trees');
// });
router.get('/details', middlewares_1.authCheck, (req, res) => {
    const treeId = Number(req.query.id);
    if (!Number.isFinite(treeId) || treeId <= 0) {
        res.status(400).json({ error: true, code: 400, message: 'Invalid tree id', payload: null });
        return;
    }
    (0, routeHelpers_1.sendRouteHandlerResponse)(treeId, familyTree_1.getTreeById, res, 'Get tree details');
});
// router.post('/create', authCheck, (req: Request<{}, {}, ManageTreeRequestPayload, {}>, res: Response) => {
//   sendRouteHandlerResponse<ManageTreeRequestPayload, APIGetFamilyTreeResponse | null>(req.body, createTree, res, 'Create family tree');
// });
router.post('/delete/:id', middlewares_1.authCheck, (req, res) => {
    const currentUSer = (0, routeHelpers_1.getSessionUser)(req) || { userId: 1 };
    const treeId = req.params.id;
    (0, routeHelpers_1.sendRouteHandlerResponse)({ id: Number(treeId), userId: currentUSer.userId, }, familyTree_1.deleteTree, res, 'Delete tree');
});
/*
* V2
*/
router.get('/index', middlewares_1.authCheck, (req, res) => {
    const currentUSer = (0, routeHelpers_1.getSessionUser)(req) || { userId: 1 };
    (0, routeHelpers_1.sendRouteHandlerResponse)(currentUSer.userId, familyTree_1.getAllTrees, res, 'Get all trees');
});
router.post('/new', middlewares_1.authCheck, (req, res) => {
    const currentUSer = (0, routeHelpers_1.getSessionUser)(req) || { userId: 1 };
    (0, routeHelpers_1.sendRouteHandlerResponse)(Object.assign(Object.assign({}, req.body), { created_by_id: currentUSer === null || currentUSer === void 0 ? void 0 : currentUSer.userId }), familyTree_1.createTreeV2, res, 'New tree create flow');
});
router.post('/bulk-delete', middlewares_1.authCheck, (req, res) => {
    const currentUser = (0, routeHelpers_1.getSessionUser)(req) || { userId: 1 };
    (0, routeHelpers_1.sendRouteHandlerResponse)({ list: req.body.list, requester: currentUser.userId }, familyTree_1.deleteAll, res, 'New tree create flow');
});
exports.default = router;
