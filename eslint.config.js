import js from '@eslint/js';
import globals from 'globals';

export default [
  js.configs.recommended,
  {files: ['js/**'], languageOptions: {globals: globals.browser}},
  {files: ['sw.js'], languageOptions: {globals: globals.serviceworker}},
  {files: ['tools/**'], languageOptions: {globals: globals.node}},
];
