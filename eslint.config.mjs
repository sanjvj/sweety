import ts from 'typescript-eslint';
export default [
  { ignores: ['**/dist/**'] },
  ...ts.configs.recommended,
  { rules: { '@typescript-eslint/no-explicit-any': 'error' } },
];
