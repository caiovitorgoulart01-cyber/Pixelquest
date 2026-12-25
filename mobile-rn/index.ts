import { registerRootComponent } from 'expo';
import { installGlobalDebugHandlers } from './src/debugLogger';

installGlobalDebugHandlers();

import App from './App';

registerRootComponent(App);
