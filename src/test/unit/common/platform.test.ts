import { isAbsolutePath } from '../../../common/platform';

describe('判断绝对路径', () => {
  it('Windows绝对路径', async () => {
    const p =
      'D:\\RT-ThreadStudio\\repo\\Extract\\ToolChain_Support_Packages\\ARM\\GNU_Tools_for_ARM_Embedded_Processors\\5.4.1\\bin/arm-none-eabi-gcc.exe';
    expect(isAbsolutePath(p)).toBe(true);
  });

  it('Unix绝对路径', async () => {
    expect(isAbsolutePath('/usr/local/bin/openocd')).toBe(true);
  });

  it('相对路径', async () => {
    expect(isAbsolutePath('rt-thread')).toBe(false);
    expect(isAbsolutePath('../..')).toBe(false);
  });
});
