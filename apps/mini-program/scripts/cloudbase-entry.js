const cloudbase = require('@cloudbase/js-sdk/app')
const { registerAuth } = require('@cloudbase/js-sdk/auth')
const { registerFunctions } = require('@cloudbase/js-sdk/functions')

registerAuth(cloudbase)
registerFunctions(cloudbase)
module.exports = cloudbase
