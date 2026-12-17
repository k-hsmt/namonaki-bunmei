/**
 * Issue #40 D5-2a-2 (docs/issue40-d5-design.md §28 Q2): CI step between fetching the browsers and running the browser tests.
 * It only starts and closes each browser the CI requires (REQUIRED_BROWSERS, default chromium,webkit) and loads a blank
 * page, so a browser that cannot start is reported as a launch failure, apart from the application's test failures.
 *   node scripts/check-browsers-launch.mjs   (exit 1 if a required browser cannot start)
 */
import {chromium,webkit} from 'playwright';
const engines={chromium,webkit},required=(process.env.REQUIRED_BROWSERS??'chromium,webkit').split(',').filter(Boolean);
let failed=false;
for(const name of required){
 const engine=engines[name];if(!engine){console.error(`browser launch failure: unknown browser ${name}`);failed=true;continue;}
 try{const browser=await engine.launch({executablePath:name==='chromium'?process.env.CHROMIUM_PATH:process.env.WEBKIT_EXECUTABLE_PATH});
  const page=await browser.newPage();await page.goto('about:blank');console.log(`${name}: launched (${browser.version()})`);await browser.close();}
 catch(error){console.error(`browser launch failure: ${name} could not start (${String(error?.message??error).split('\n')[0]})`);failed=true;}
}
if(failed)process.exitCode=1;
