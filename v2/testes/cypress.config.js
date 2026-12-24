const { defineConfig } = require('cypress')

module.exports = defineConfig({
  e2e: {
    baseUrl: 'https://tsvini.github.io/flowdesk/',
  },
})
