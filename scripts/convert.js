#!/usr/bin/env node
/**
 * env.yml과 카드 CSV를 읽어 브라우저용 data.js를 생성한다.
 *
 * 사용법:
 *   node convert.js
 *
 * 외부 패키지는 필요하지 않다. CSV와 env.yml을 수정한 뒤 이 스크립트를
 * 다시 실행하면 웹 페이지에서 사용하는 data.js가 갱신된다.
 */

"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");

function fail(message) {
  console.error(message);
  process.exit(1);
}

// key: value 형태와 # 주석만 지원하는 간단한 YAML 파서.
function parseSimpleYaml(text) {
  const result = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.split("#", 1)[0].trim();
    if (!line || !line.includes(":")) continue;

    const separator = line.indexOf(":");
    const key = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim().replace(/^("|')|("|')$/g, "");
    result[key] = value;
  }
  return result;
}

function loadEnv(envPath) {
  let env;
  try {
    env = parseSimpleYaml(fs.readFileSync(envPath, "utf8").replace(/^\uFEFF/, ""));
  } catch (error) {
    fail(`env.yml을 읽을 수 없습니다: ${error.message}`);
  }

  const required = ["directory_name", "main_file", "sub_file"];
  const missing = required.filter((key) => !env[key]);
  if (missing.length) fail(`env.yml에 다음 키가 없습니다: ${missing.join(", ")}`);
  return env;
}

// RFC 4180의 따옴표와 줄바꿈이 포함된 필드를 처리하는 최소 CSV 파서.
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (field || row.length) {
    row.push(field.replace(/\r$/, ""));
    rows.push(row);
  }
  return rows;
}

function loadCards(csvPath, imageBase) {
  let rows;
  try {
    rows = parseCsv(fs.readFileSync(csvPath, "utf8").replace(/^\uFEFF/, ""));
  } catch (error) {
    fail(`${path.basename(csvPath)}을 읽을 수 없습니다: ${error.message}`);
  }

  const headers = rows.shift() || [];
  const headerIndex = Object.fromEntries(headers.map((header, index) => [header.trim(), index]));
  const fileName = path.basename(csvPath);

  return rows.reduce((cards, row, index) => {
    const valueOf = (header) => (row[headerIndex[header]] || "").trim();
    const name = valueOf("이름");
    if (!name) return cards;

    const description = valueOf("설명") || null;
    const imagePath = valueOf("이미지경로") || null;
    cards.push({
      id: `${fileName}-${index}`,
      name,
      desc: description,
      img: imagePath ? path.posix.join(imageBase, imagePath.replace(/\\/g, "/")) : null,
    });
    return cards;
  }, []);
}

function findDataDirectory(env) {
  const configured = path.join(ROOT, "data", env.directory_name);
  if (fs.existsSync(configured)) {
    return { directory: configured, imageBase: `data/${env.directory_name}` };
  }

  // data/ 바로 아래에 CSV가 있는 단순한 구조도 지원한다.
  return { directory: path.join(ROOT, "data"), imageBase: "data" };
}

function main() {
  const env = loadEnv(path.join(ROOT, "config", "env.yml"));
  const source = findDataDirectory(env);
  const mainCards = loadCards(path.join(source.directory, env.main_file), source.imageBase);
  const subCards = loadCards(path.join(source.directory, env.sub_file), source.imageBase);

  if (!mainCards.length) fail("main 카드가 0개입니다. CSV 내용을 확인하세요.");
  if (!subCards.length) fail("sub 카드가 0개입니다. CSV 내용을 확인하세요.");

  const payload = {
    directoryName: env.directory_name,
    title: env.title || "Fun Employed",
    main: mainCards,
    sub: subCards,
  };
  const outputPath = path.join(ROOT, "data", "data.js");
  const output = [
    "// 이 파일은 scripts/convert.js가 자동 생성합니다. 직접 수정하지 마세요.",
    `window.GAME_DATA = ${JSON.stringify(payload, null, 2)};`,
    "",
  ].join("\n");

  fs.writeFileSync(outputPath, output, "utf8");
  console.log(`data.js 생성 완료 (main ${mainCards.length}장, sub ${subCards.length}장) -> ${outputPath}`);
}

main();
