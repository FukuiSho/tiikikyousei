// Firestore / Storage セキュリティルールのテスト（Firebase エミュレーター上で実行）
// 実行: npm run test:rules
module.exports = {
  preset: "jest-expo/node",
  testMatch: ["<rootDir>/tests/rules/**/*.test.ts"],
  testTimeout: 30000,
};
