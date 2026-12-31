#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function main() {
  const root = process.cwd();
  const versionPath = path.join(root, 'version.json');
  const pkgPath = path.join(root, 'package.json');

  const verData = readJson(versionPath);
  const pkgData = fs.existsSync(pkgPath) ? readJson(pkgPath) : {};

  const versionName = String(verData.version || pkgData.version || '10.10.5').trim();
  const parts = versionName.split('.').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    throw new Error(`Invalid version format: ${versionName}`);
  }
  const computedCode = parts[0] * 10000 + parts[1] * 100 + parts[2];
  const versionCode = Number.isFinite(Number(verData.versionCode))
    ? Number(verData.versionCode)
    : computedCode;

  const candidateGradleFiles = [
    path.join(root, 'android', 'app', 'build.gradle'),
    path.join(root, 'app', 'build.gradle'),
  ];

  let patchedAny = false;
  for (const gradlePath of candidateGradleFiles) {
    if (!fs.existsSync(gradlePath)) continue;
    let content = fs.readFileSync(gradlePath, 'utf8');
    const nextContent = content
      .replace(/versionCode\s+\d+/g, `versionCode ${versionCode}`)
      .replace(/versionName\s+"[^"]+"/g, `versionName "${versionName}"`);
    if (nextContent !== content) {
      fs.writeFileSync(gradlePath, nextContent, 'utf8');
      patchedAny = true;
      console.log(`Patched ${gradlePath} -> versionCode ${versionCode}, versionName "${versionName}"`);
    }
  }

  const nativeDir = path.join(root, 'native', 'android');
  if (fs.existsSync(nativeDir)) {
    const javaFiles = fs.readdirSync(nativeDir).filter((f) => f.endsWith('.java'));
    console.log(`Verified native Android Java sources (${javaFiles.length} files) in ${nativeDir}`);
  }

  if (!patchedAny) {
    console.log(`No local app/build.gradle found; target versionName "${versionName}" and versionCode ${versionCode} ready for CI.`);
  }
}

main();
