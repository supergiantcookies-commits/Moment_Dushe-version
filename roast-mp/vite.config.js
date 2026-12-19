import { defineConfig } from 'vite'
import uni from '@dcloudio/vite-plugin-uni'
import { cpSync, existsSync } from 'fs'
import { resolve } from 'path'

// 打小程序包时，把云函数目录一起复制到 dist/build/mp-weixin/cloudfunctions，
// 这样微信开发者工具导入 dist 后能直接右键云函数“上传并部署”。
const copyCloudFunctions = () => ({
  name: 'copy-cloudfunctions',
  closeBundle() {
    if (process.env.UNI_PLATFORM !== 'mp-weixin') return
    const src = resolve(__dirname, 'cloudfunctions')
    const out = process.env.UNI_OUTPUT_DIR || resolve(__dirname, 'dist/build/mp-weixin')
    if (existsSync(src)) cpSync(src, resolve(out, 'cloudfunctions'), { recursive: true })
  },
})

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    uni(),
    copyCloudFunctions(),
  ],
})
