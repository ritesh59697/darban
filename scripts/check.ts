import {checkCounterparty} from '../src/check.js';
console.log(JSON.stringify(await checkCounterparty(process.argv[2]),null,1));
