var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// ../../.gemini/antigravity/brain/ea0bf38a-69d1-4d3e-b382-ad9dbd9ced6b/scratch/check_customers.ts
var import_app = require("firebase-admin/app");
var import_firestore = require("firebase-admin/firestore");
var import_fs = __toESM(require("fs"));
var import_path = __toESM(require("path"));
var serviceAccountPath = import_path.default.join(process.cwd(), "api", "firebase-service-account.json");
var serviceAccount = JSON.parse(import_fs.default.readFileSync(serviceAccountPath, "utf8"));
(0, import_app.initializeApp)({
  credential: (0, import_app.cert)(serviceAccount)
});
var db = (0, import_firestore.getFirestore)();
async function check() {
  const snapshot = await db.collection("pos_customers").where("smsOptIn", "==", true).get();
  console.log(`Query size: ${snapshot.size}`);
  snapshot.forEach((doc) => {
    console.log(doc.id, doc.data());
  });
}
check().catch(console.error);
