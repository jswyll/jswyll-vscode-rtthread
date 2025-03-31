import type { Options } from '@wdio/types';
import { join, resolve } from 'path';
import * as nyc from 'nyc';
import { existsSync, readFileSync } from 'fs';
import { parse } from 'jsonc-parser';
import { execSync } from 'child_process';
import { MyLogger, MyLoggerLevel } from '../common/logger';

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

const logger = new MyLogger('wdio.conf', MyLoggerLevel.Info);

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
const storagePath = resolve('.wdio-vscode-service/storage');
const vscodeVersion = '1.98.2';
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
    version: vscodeVersion,
    userSettings: {
      'extensions.autoCheckUpdates': false,
    },
    workspacePath: localConfig.wdio.workspaceFolder || undefined,
    storagePath,
    vscodeArgs: {
      disableExtensions: false,
      enableProposedApi: true,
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

  beforeSession: async function () {
    // 安装依赖的扩展
    const packageJSON = JSON.parse(readFileSync(resolve(extensionPath, 'package.json'), 'utf-8'));
    let extJSON: Array<{
      identifier: {
        id: string;
      };
    }> = [];
    const extJsonPath = join(storagePath, 'extensions/extensions.json');
    if (existsSync(extJsonPath)) {
      extJSON = JSON.parse(readFileSync(extJsonPath, 'utf-8'));
    }
    logger.debug('extJSON:', extJSON);
    for (const extId of packageJSON.extensionDependencies) {
      if (!extJSON.some((ext) => ext.identifier.id === extId)) {
        logger.info(`install ${extId}...`);
        const vscodeCmdPath = resolve(
          `.wdio-vscode-service/vscode-${process.platform}-${process.arch}-archive-${vscodeVersion}/bin/code`,
        );

        execSync(
          `${vscodeCmdPath} --force --install-extension ${extId} --extensions-dir=${join(storagePath, 'extensions')} --user-data-dir=${join(storagePath, 'settings')}`,
          {
            stdio: 'inherit',
          },
        );
      }
    }
  },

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
