import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'
import { watchScreen } from './lib/screenFit.svelte'

watchScreen()

const app = mount(App, {
  target: document.getElementById('app')!,
})

export default app
