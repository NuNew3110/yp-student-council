import fs from "node:fs";

const packagePath = "node_modules/@firebase/firestore/package.json";

if (!fs.existsSync(packagePath)) {
  console.log("Firestore package not installed; skipping patch.");
  process.exit(0);
}

const pkg = JSON.parse(fs.readFileSync(packagePath, "utf8"));

if (!pkg.exports?.["."]) {
  throw new Error("Firestore exports structure is unexpected.");
}

if (pkg.exports["."].node) {
  delete pkg.exports["."].node;
  fs.writeFileSync(packagePath, JSON.stringify(pkg, null, 2) + "\n");
  console.log("Firestore Node export removed successfully.");
} else {
  console.log("Firestore Node export already removed.");
}
