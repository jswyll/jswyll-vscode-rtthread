import type { Options } from '@wdio/types';
import { resolve } from 'path';
import * as nyc from 'nyc';
import { readFileSync } from 'fs';
import { parse } from 'jsonc-parser';

/**
 * config.local.json文件的内容
 */
interface MyLocalConfig {
  /**
   * WebdriverIO测试的配置
   */
  wdio: {
    /**
     * 指定测试用例文件的数组，可以使用通配符，应为编译后的js文件（相对于wdio.conf.js的路径），
     * 例如`[\"e2e/extension.test.js\"]`
     */
    specs?: string[];

    /**
     * 指定打开的工作区文件夹，默认为之前打开的文件夹
     */
    workspaceFolder?: string;
  };
}

/**
 * 读取config.local.json文件的内容
 */
let localConfig: MyLocalConfig = {
  wdio: {},
};

try {
  localConfig = parse(readFileSync(resolve('config.local.jsonc'), 'utf-8'));
} catch {}

let extensionPath = resolve('.');
if (/^[a-zA-Z]:[\\/]/.test(extensionPath)) {
  extensionPath = extensionPath[0].toUpperCase() + extensionPath.slice(1);
}

const grep = [];
const isWebTest = Boolean(parseInt(process.env.VSCODE_WEB_TESTS || '', 10));
const capabilities: WebdriverIO.Capabilities = {
  ...(isWebTest
    ? {
        browserName: 'chrome',
        'goog:chromeOptions': {
          args: ['--headless', '--disable-gpu', '--window-size=1440,735'],
        },
      }
    : {
        browserName: 'vscode',
        browserVersion: process.env.VSCODE_VERSION || 'stable',
      }),
  'wdio:vscodeOptions': {
    extensionPath,
    version: 'insiders',
    userSettings: {
      'coverage.lcov': { enabled: true },
      'extensions.autoCheckUpdates': false,
    },
    workspacePath: localConfig.wdio.workspaceFolder || undefined,
    storagePath: resolve('.wdio-vscode-service/storage'),
    vscodeArgs: {
      disableExtensions: false,
      enableProposedApi: true,
      enableCoverage: true,
    },
  },
};

if (isWebTest) {
  grep.push('skipWeb');
  if (process.env.CI) {
    grep.push('skipWebCI');
  }
}

export const config: Options.Testrunner = {
  bail: 0,
  baseUrl: 'http://localhost',
  capabilities: [capabilities],
  connectionRetryCount: 1,
  connectionRetryTimeout: 120000,
  exclude: [],
  framework: 'mocha',
  logLevel: 'info',
  maxInstances: 1,
  mochaOpts: {
    ui: 'bdd',
    timeout: 600000,
    grep: grep.length > 0 ? grep.join('|') : undefined,
    invert: true,
  },
  reporters: [
    ['spec', { addConsoleLogs: true, showPreface: false }],
    [
      'allure',
      {
        outputDir: '.wdio-vscode-service/allure-results',
        disableWebdriverStepsReporting: true,
        disableWebdriverScreenshotsReporting: true,
      },
    ],
  ],
  services: ['vscode'],
  specFileRetries: 1,
  specs: localConfig.wdio.specs || ['./**/*.test.js'],
  waitforTimeout: 600000,

  afterSession: async function () {
    const coverageWriter = new nyc({
      all: true,
      cwd: extensionPath,
      exclude: ['**/test/**'],
      reporter: ['lcov', 'text-summary'],
      reportDir: resolve(extensionPath, 'coverage/test/coverage'),
      tempDirectory: resolve(extensionPath, 'coverage/test/.nyc_output'),
    });
    coverageWriter.writeCoverageFile();
    await coverageWriter.report();
  },
};
