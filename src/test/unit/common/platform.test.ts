import { convertPathToUnixLike, isAbsolutePath } from '../../../common/platform';

describe('将路径转换为Unix风格', () => {
  it('路径分隔符应全转为左斜杠', async () => {
    expect(convertPathToUnixLike('/home/.env\\.venv')).toBe('/home/.env/.venv');
  });

  it('连续的分隔符应合并为一个', async () => {
    expect(convertPathToUnixLike('/home/.env\\/\\.venv')).toBe('/home/.env/.venv');
  });

  it('Windows盘符应转为小写', async () => {
    expect(convertPathToUnixLike('D:\\RT-ThreadStudio\\workspace')).toBe('d:/RT-ThreadStudio/workspace');
  });

  it('应移除末尾的路径分隔符', async () => {
    expect(convertPathToUnixLike('/home/.env/.venv/')).toBe('/home/.env/.venv');
  });
});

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
