// 后端接口放在这一个文件里。
// 两种接法，填了 cloudEnv 就走微信云开发，没填就走阿里云中转：
// 1. 微信云开发（正式上线用）：截图先传到云存储，再调云函数 roast（代码在 roast-mp/cloudfunctions/roast）。
//    不需要自己的域名和 ICP 备案，真机也不用开“开发调试”。按微信用户每天计次，AI 输出过微信内容安全。
//    cloudEnv 填云开发控制台里的“环境 ID”（不是密钥，可以写在这里）。
// 2. 阿里云中转（内测老办法）：和网页版共用，fcapp.run 默认域名没有备案，真机必须开“开发调试”。
export const CONFIG = {
  cloudEnv: "", // 例如 "roast-1a2b3c"，拿到环境 ID 后填这里，重新打包
  cloudFunction: "roast",
  endpoint: "https://moment-proxy-nmtmdmkilz.cn-hangzhou.fcapp.run",
  model: "glm-4.6v-flash", // 后端会按自己的顺序换模型，这里只是占位
  timeout: 60000,
};
