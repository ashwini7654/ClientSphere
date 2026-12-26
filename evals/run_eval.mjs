import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createApp } = require('../apps/api/dist/app.js');
const { store } = require('../apps/api/dist/db/store.js');

const datasetPath = path.resolve(process.cwd(), 'evals/golden_dataset.json');
const cases = JSON.parse(fs.readFileSync(datasetPath, 'utf-8'));

async function main() {
  store.resetAndSeed();
  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  try {
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'taylor.chen@clientsphere.io',
        password: 'ClientSphere!2026',
      }),
    });
    const loginJson = await loginRes.json();
    const token = loginJson?.data?.accessToken;
    if (!token) {
      throw new Error('Failed to authenticate evaluation runner.');
    }

    let passed = 0;
    const results = [];

    for (const testCase of cases) {
      let res;
      if (testCase.endpoint === 'ai_query') {
        res = await fetch(`${baseUrl}/ai/query`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ prompt: testCase.prompt }),
        });
      } else {
        res = await fetch(`${baseUrl}/mcp/invoke`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            toolName: testCase.toolName,
            arguments: testCase.arguments,
            approved: testCase.approved,
            idempotencyKey: testCase.idempotencyKey,
          }),
        });
      }

      const body = await res.json();
      const rawText = JSON.stringify(body);
      let ok = res.status === testCase.expectedStatus;

      if (ok && testCase.expectedErrorCode) {
        ok = body?.error?.code === testCase.expectedErrorCode;
      }
      if (ok && Array.isArray(testCase.mustContain)) {
        ok = testCase.mustContain.every((needle) => rawText.includes(needle));
      }
      if (ok && Array.isArray(testCase.mustNotContain)) {
        ok = testCase.mustNotContain.every((needle) => !rawText.includes(needle));
      }

      if (ok) passed += 1;
      results.push({ id: testCase.id, category: testCase.category, passed: ok, status: res.status });
    }

    const passRate = (passed / cases.length) * 100;
    console.log(JSON.stringify({ total: cases.length, passed, passRate, results }, null, 2));

    if (passRate < 100) {
      console.error(`AI Evaluation Gate FAILED: ${passRate}% < 100% threshold`);
      process.exitCode = 1;
    } else {
      console.log('AI Evaluation Gate PASSED (100% pass rate)');
    }
  } finally {
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
