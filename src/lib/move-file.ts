import fs from 'node:fs'

/**
 * Moves a file, preferring an atomic rename on the same volume.
 * A rename across volumes fails with EXDEV, so only then fall back to
 * the slower copy-then-delete that used to be the only path.
 */
export const moveFile = async (src: string, dest: string) => {
  try {
    await fs.promises.rename(src, dest)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EXDEV') {
      throw error
    }
    await fs.promises.copyFile(src, dest)
    await fs.promises.rm(src)
  }
}
