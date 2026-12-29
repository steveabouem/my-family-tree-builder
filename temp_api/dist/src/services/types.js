"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CollaboratorInvite = exports.TreeVisibility = exports.MemberVisibility = exports.Kinship = exports.MaritalStatus = exports.Gender = void 0;
var Gender;
(function (Gender) {
    Gender["Male"] = "male";
    Gender["Female"] = "female";
    Gender["Other"] = "other";
})(Gender || (exports.Gender = Gender = {}));
var MaritalStatus;
(function (MaritalStatus) {
    MaritalStatus["Single"] = "single";
    MaritalStatus["Married"] = "married";
    MaritalStatus["Divorced"] = "divorced";
    MaritalStatus["Widowed"] = "widowed";
    MaritalStatus["Separated"] = "separated";
    MaritalStatus["other"] = "other";
})(MaritalStatus || (exports.MaritalStatus = MaritalStatus = {}));
var Kinship;
(function (Kinship) {
    Kinship["sibling"] = "sibling";
    Kinship["parent"] = "parent";
    Kinship["spouse"] = "spouse";
    Kinship["child"] = "child";
})(Kinship || (exports.Kinship = Kinship = {}));
var MemberVisibility;
(function (MemberVisibility) {
    MemberVisibility["public"] = "public";
    MemberVisibility["family_only"] = "family_only";
    MemberVisibility["private"] = "private";
})(MemberVisibility || (exports.MemberVisibility = MemberVisibility = {}));
var TreeVisibility;
(function (TreeVisibility) {
    TreeVisibility["public"] = "public";
    TreeVisibility["private"] = "private";
    TreeVisibility["invite_only"] = "invite_only";
})(TreeVisibility || (exports.TreeVisibility = TreeVisibility = {}));
var CollaboratorInvite;
(function (CollaboratorInvite) {
    CollaboratorInvite["pending"] = "pending";
    CollaboratorInvite["accepted"] = "accepted";
    CollaboratorInvite["revoked"] = "revoked";
})(CollaboratorInvite || (exports.CollaboratorInvite = CollaboratorInvite = {}));
