import { render } from 'preact'
import './ui/styles.css'
import { App } from './ui/App'
import { initStore } from './state/store'

void initStore()
render(<App />, document.getElementById('app')!)
