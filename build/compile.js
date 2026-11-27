// Compiles a global-script (non-module) TypeScript project and concatenates its
// per-file output into bundles, in the same order tsc's removed `outFile` option
// used. Replaces `outFile` + `module: "amd"`.
//
// The tsconfig needs `outDir` and `rootDir`. Each bundle collects the files under
// one source directory, so one tsc program can produce e.g. pantheon.js and game.js.

const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const USE_SHELL = process.platform === 'win32';
const USE_STRICT = /^"use strict";\r?\n/;

/**
 * @param {string} directory Root directory; all paths below are relative to it.
 * @param {{ tsconfig: string, outDir: string, rootDir: string, bundles: { sourceDir: string, out: string }[] }} project
 * @param {{ watch?: boolean }} options
 * @returns {number | undefined} tsc's exit code for a one-off build; undefined in watch mode.
 */
exports.compile = function(directory, project, options = {}) {
    let args = ['-p', project.tsconfig];

    if (!options.watch) {
        let result = runTsc(spawnSync, directory, args, { stdio: 'inherit' });
        if (result.error) return tscNotFound(result.error);
        writeBundles(directory, project);
        return result.status ?? 1;
    }

    args.push('-w', '--preserveWatchOutput');
    let tsc = runTsc(spawn, directory, args, { stdio: ['ignore', 'pipe', 'inherit'] });
    tsc.on('error', error => process.exit(tscNotFound(error)));
    let buffer = '';
    tsc.stdout.on('data', chunk => {
        process.stdout.write(chunk);
        buffer += chunk.toString();
        let lines = buffer.split('\n');
        buffer = lines.pop();
        // tsc prints this at the end of every (re)build.
        if (lines.some(line => /Watching for file changes/.test(line))) {
            writeBundles(directory, project);
        }
    });
    tsc.on('exit', code => process.exit(code ?? 1));
    return undefined;
}

function writeBundles(directory, project) {
    let sources = listSourceFiles(directory, project.tsconfig);
    if (!sources) return;

    let outDir = path.resolve(directory, project.outDir);
    let rootDir = path.resolve(directory, project.rootDir);

    for (let bundle of project.bundles) {
        let sourceDir = path.resolve(directory, bundle.sourceDir) + path.sep;
        let files = sources
            .filter(source => source.startsWith(sourceDir))
            .map(source => path.join(outDir, path.relative(rootDir, source).replace(/\.tsx?$/, '.js')));
        writeBundle(path.resolve(directory, bundle.out), files);
    }
}

function writeBundle(out, files) {
    let useStrict = false;
    let parts = [];
    for (let file of files) {
        if (!fs.existsSync(file)) {
            console.error(`[compile] Missing ${file}; not writing ${out}`);
            return;
        }
        let contents = fs.readFileSync(file, 'utf-8');
        if (USE_STRICT.test(contents)) {
            useStrict = true;
            contents = contents.replace(USE_STRICT, '');
        }
        parts.push(contents);
    }

    // `outFile` emitted a single "use strict" at the top when strict mode was on.
    let result = (useStrict ? '"use strict";\n' : '') + parts.join('');
    if (fs.existsSync(out) && fs.readFileSync(out, 'utf-8') === result) return;
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, result);
    console.log(`[compile] Wrote ${out} (${files.length} files)`);
}

// Program file order, which is the order `outFile` concatenated in.
function listSourceFiles(directory, tsconfig) {
    let result = runTsc(spawnSync, directory, ['-p', tsconfig, '--listFilesOnly'], { encoding: 'utf-8' });
    if (!result.stdout) {
        console.error(`[compile] Could not list files for ${tsconfig}:\n${result.stderr}`);
        return undefined;
    }
    return result.stdout
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(line => /\.tsx?$/.test(line) && !/\.d\.tsx?$/.test(line))
        .map(line => path.resolve(directory, line));
}

// Uses, in order: the TSC environment variable, the project's own TypeScript
// (node_modules), then `tsc` from PATH.
function runTsc(spawnFn, directory, args, options) {
    options = { cwd: directory, ...options };
    if (process.env.TSC) {
        return spawnFn(process.env.TSC, args, { ...options, shell: USE_SHELL });
    }
    let local = path.join(directory, 'node_modules', 'typescript', 'bin', 'tsc');
    if (fs.existsSync(local)) {
        return spawnFn(process.execPath, [local, ...args], options);
    }
    return spawnFn('tsc', args, { ...options, shell: USE_SHELL });
}

function tscNotFound(error) {
    if (error.code !== 'ENOENT') throw error;
    console.error('[compile] Could not find tsc. Install TypeScript in the project (npm i -D typescript),');
    console.error('[compile] make sure tsc is on the PATH this process sees, or set the TSC environment variable.');
    return 1;
}
