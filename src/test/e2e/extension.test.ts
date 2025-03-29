import { browser, expect } from '@wdio/globals';

describe('vscode扩展宿主', () => {
  it('应能加载vscode', async () => {
    const workbench = await browser.getWorkbench();
    expect(await workbench.getTitleBar().getTitle()).toContain('[Extension Development Host]');
  });

  after(async () => {
    await new Promise((resolve) => setTimeout(resolve, 3000));
  });
});
