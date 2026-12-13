const assert = require('node:assert/strict')
const automator = require('miniprogram-automator')

async function main() {
  const mini = await automator.connect({ wsEndpoint: process.env.MINI_AUTOMATION_URL || 'ws://127.0.0.1:9420' })
  try {
    const result = await mini.evaluate(async () => {
      if (getApp().globalData.designPreview) throw new Error('请先切换到原生云端模式')
      const app = await require('utils/cloudbase.js').ensureSession()
      const { data } = await app.auth.getSession()
      const checks = []
      for (const action of ['health', 'matches', 'members', 'leaderboard']) {
        const response = await app.callFunction({ name: 'cbf1488-mini', data: { action } })
        checks.push({ action, ok: response.result && response.result.ok === true, requestId: response.requestId })
      }
      return { appId: wx.getAccountInfoSync().miniProgram.appId, env: app.config.env, authenticated: !!(data && data.session), checks }
    })
    assert.equal(result.appId, 'wxedf9f387225eb054')
    assert.equal(result.env, 'huge-ocelot-d9gufllb9595dcbcc')
    assert.equal(result.authenticated, true)
    for (const check of result.checks) assert.equal(check.ok, true, check.action)
    for (const name of ['matches', 'leaderboard', 'members', 'profile']) {
      const page = await mini.reLaunch(`/pages/${name}/index`)
      const deadline = Date.now() + 25000
      while ((await page.data()).loading && Date.now() < deadline) await page.waitFor(100)
      assert.equal(!!(await page.data()).loading, false, `${name}: loading timeout`)
      assert.equal((await page.data()).error || '', '', name)
    }
    await mini.reLaunch('/pages/matches/index')
    // 只输出环境和请求 ID；不输出用户资料、会话或认证响应。
    console.log(JSON.stringify(result, null, 2))
  } finally {
    await mini.disconnect()
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1 })
