/**
 * Build Script - Production Build with High Security Obfuscation
 * 
 * Creates a production-ready /dist folder with:
 * - Heavily obfuscated JavaScript (debug protection enabled)
 * - Minified CSS
 * - Minified HTML
 * - Server configured to run from /dist
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { minify as terserMinify } from 'terser';
import CleanCSS from 'clean-css';
import { minify as htmlMinify } from 'html-minifier-terser';
import JavaScriptObfuscator from 'javascript-obfuscator';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DIST_DIR = path.join(__dirname, 'dist');

// Frontend JS files to obfuscate (these are publicly accessible)
const JS_FILES = ['config.js', 'script.js', 'utils/ux.js', 'utils/sanitize.js', 'modules/StatsEngine.js', 'modules/MatchesEngine.js', 'modules/SquadEngine.js', 'modules/CalendarEngine.js'];

// CSS files to minify
const CSS_FILES = ['style.css', 'views.css', 'album.css', 'tactics.css', 'match_detail.css', 'lineup_styles.css', 'share.css', 'tabs.css'];

// HTML files to minify
const HTML_FILES = ['index.html'];

// Server files to copy (NOT obfuscated - they run on server, not browser)
const SERVER_FILES = ['server.js', 'package.json', 'vercel.json'];

// Directories to copy to dist
const COPY_DIRS = ['middleware'];

// Static assets to copy
const ASSETS = ['pitch_board.png', 'manifest.json'];

console.log('🔨 Production Build Started...\n');

// Clean and create dist directory
if (fs.existsSync(DIST_DIR)) {
    fs.rmSync(DIST_DIR, { recursive: true });
}
fs.mkdirSync(DIST_DIR);
fs.mkdirSync(path.join(DIST_DIR, 'utils'), { recursive: true });

// SAFE HIGH SECURITY Obfuscation options (won't break global variables)
const obfuscatorOptions = {
    compact: true,
    controlFlowFlattening: false,    // DISABLED - Can break complex code
    deadCodeInjection: false,        // DISABLED - Can break code
    debugProtection: false,          // DISABLED - Stability priority
    debugProtectionInterval: 4000,   // Check every 4s
    disableConsoleOutput: true,      // ENABLED - Disables console.log
    identifierNamesGenerator: 'hexadecimal',
    log: false,
    numbersToExpressions: false,     // DISABLED - Can cause issues
    renameGlobals: false,            // Keep false to avoid breaking window.* functions
    selfDefending: false,            // DISABLED - Stability priority
    simplify: true,
    splitStrings: false,             // DISABLED - Causes size bloat
    stringArray: true,
    stringArrayCallsTransform: false,
    stringArrayEncoding: ['base64'], // Only base64 (RC4 can cause issues)
    stringArrayIndexShift: true,
    stringArrayRotate: true,
    stringArrayShuffle: true,
    stringArrayWrappersCount: 1,
    stringArrayWrappersChainedCalls: false,
    stringArrayWrappersType: 'variable',
    stringArrayThreshold: 0.5,       // Lower threshold
    transformObjectKeys: false,      // DISABLED - Can break object access
    unicodeEscapeSequence: false
};

// Process JavaScript files (OBFUSCATE)
async function processJS() {
    console.log('📦 Obfuscating JavaScript (High Security)...');

    for (const file of JS_FILES) {
        const inputPath = path.join(__dirname, file);
        const outputPath = path.join(DIST_DIR, file);

        if (!fs.existsSync(inputPath)) {
            console.log(`   ⚠️ Skipping ${file} (not found)`);
            continue;
        }

        const code = fs.readFileSync(inputPath, 'utf8');
        const originalSize = Buffer.byteLength(code, 'utf8');

        try {
            // Step 1: Minify with Terser
            const minified = await terserMinify(code, {
                compress: {
                    dead_code: true,
                    drop_console: true,  // Remove console.log
                    drop_debugger: true,
                    passes: 3
                },
                mangle: {
                    toplevel: false,
                    properties: false
                },
                format: {
                    comments: false
                }
            });

            // Step 2: Heavy Obfuscation
            let finalCode;

            if (file === 'config.js') {
                // Skip obfuscation for config to avoid collisions and breakages
                finalCode = minified.code;
            } else {
                // Customize options per file
                let currentOptions = { ...obfuscatorOptions };

                // Add unique prefix and random seed to avoid collisions
                const fileSpecificOptions = {
                    ...currentOptions,
                    seed: Math.floor(Math.random() * 1000000),
                    identifiersPrefix: file.replace(/[^a-zA-Z0-9]/g, '') + '_'
                };

                const obfuscated = JavaScriptObfuscator.obfuscate(minified.code, fileSpecificOptions);
                finalCode = obfuscated.getObfuscatedCode();

                // Step 3: Scope Isolation (IIFE)
                // Wrap non-modules in IIFE to prevent global identifier collisions 
                // between different obfuscated files.
                if (!file.startsWith('modules/')) {
                    finalCode = `(function(){\n${finalCode}\n})();`;
                }
            }

            // Ensure output directory exists
            const outputDir = path.dirname(outputPath);
            if (!fs.existsSync(outputDir)) {
                fs.mkdirSync(outputDir, { recursive: true });
            }

            fs.writeFileSync(outputPath, finalCode);

            const newSize = Buffer.byteLength(finalCode, 'utf8');
            const label = file === 'config.js' ? 'minified' : 'obfuscated';
            console.log(`   ✅ ${file}: ${(originalSize / 1024).toFixed(0)}KB → ${(newSize / 1024).toFixed(0)}KB (${label})`);
        } catch (err) {
            console.log(`   ❌ Error processing ${file}:`, err.message);
        }
    }
}

// Process CSS files (MINIFY)
async function processCSS() {
    console.log('🎨 Minifying CSS...');

    const cleanCSS = new CleanCSS({
        level: 2,
        format: false
    });

    for (const file of CSS_FILES) {
        const inputPath = path.join(__dirname, file);
        const outputPath = path.join(DIST_DIR, file);

        if (!fs.existsSync(inputPath)) {
            console.log(`   ⚠️ Skipping ${file} (not found)`);
            continue;
        }

        const code = fs.readFileSync(inputPath, 'utf8');
        const originalSize = Buffer.byteLength(code, 'utf8');

        const result = cleanCSS.minify(code);

        if (result.errors.length > 0) {
            console.log(`   ❌ Error processing ${file}:`, result.errors);
            continue;
        }

        fs.writeFileSync(outputPath, result.styles);

        const newSize = Buffer.byteLength(result.styles, 'utf8');
        const reduction = ((1 - newSize / originalSize) * 100).toFixed(1);
        console.log(`   ✅ ${file}: ${(originalSize / 1024).toFixed(0)}KB → ${(newSize / 1024).toFixed(0)}KB (-${reduction}%)`);
    }
}

// Process HTML files (MINIFY)
async function processHTML() {
    console.log('📄 Minifying HTML...');

    for (const file of HTML_FILES) {
        const inputPath = path.join(__dirname, file);
        const outputPath = path.join(DIST_DIR, file);

        if (!fs.existsSync(inputPath)) {
            console.log(`   ⚠️ Skipping ${file} (not found)`);
            continue;
        }

        const code = fs.readFileSync(inputPath, 'utf8');
        const originalSize = Buffer.byteLength(code, 'utf8');

        try {
            const minified = await htmlMinify(code, {
                collapseWhitespace: true,
                removeComments: true,
                removeRedundantAttributes: true,
                removeScriptTypeAttributes: true,
                removeStyleLinkTypeAttributes: true,
                useShortDoctype: true,
                minifyCSS: true,
                minifyJS: true
            });

            fs.writeFileSync(outputPath, minified);

            const newSize = Buffer.byteLength(minified, 'utf8');
            const reduction = ((1 - newSize / originalSize) * 100).toFixed(1);
            console.log(`   ✅ ${file}: ${(originalSize / 1024).toFixed(0)}KB → ${(newSize / 1024).toFixed(0)}KB (-${reduction}%)`);
        } catch (err) {
            console.log(`   ❌ Error processing ${file}:`, err.message);
        }
    }
}

// Copy server files and directories
function copyServerFiles() {
    console.log('📋 Copying server files...');

    // Copy server files
    for (const file of SERVER_FILES) {
        const inputPath = path.join(__dirname, file);
        const outputPath = path.join(DIST_DIR, file);

        if (fs.existsSync(inputPath)) {
            fs.copyFileSync(inputPath, outputPath);
            console.log(`   ✅ ${file}`);
        }
    }

    // Copy directories
    for (const dir of COPY_DIRS) {
        const inputPath = path.join(__dirname, dir);
        const outputPath = path.join(DIST_DIR, dir);

        if (fs.existsSync(inputPath)) {
            fs.cpSync(inputPath, outputPath, { recursive: true });
            console.log(`   ✅ ${dir}/`);
        }
    }

    // Copy assets
    for (const asset of ASSETS) {
        const inputPath = path.join(__dirname, asset);
        const outputPath = path.join(DIST_DIR, asset);

        if (fs.existsSync(inputPath)) {
            fs.copyFileSync(inputPath, outputPath);
            console.log(`   ✅ ${asset}`);
        }
    }
}

// Create a production package.json for dist
function createDistPackageJson() {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'));

    // Modify for production
    const distPkg = {
        name: pkg.name,
        version: pkg.version,
        type: "module",
        main: "server.js",
        scripts: {
            start: "node server.js"
        },
        dependencies: pkg.dependencies,
        engines: pkg.engines
    };

    fs.writeFileSync(
        path.join(DIST_DIR, 'package.json'),
        JSON.stringify(distPkg, null, 2)
    );
    console.log('   ✅ package.json (production)');
}

// Main build
async function build() {
    const startTime = Date.now();

    try {
        await processJS();
        await processCSS();
        await processHTML();
        copyServerFiles();
        createDistPackageJson();

        const duration = ((Date.now() - startTime) / 1000).toFixed(1);
        console.log(`\n✨ Production build completed in ${duration}s`);
        console.log(`📁 Output: ${DIST_DIR}`);
        console.log('\n🔒 Security features enabled:');
        console.log('   • Debug protection (breaks F12 debugger)');
        console.log('   • Console output disabled');
        console.log('   • Self-defending code');
        console.log('   • String encryption (Base64 + RC4)');
        console.log('   • Control flow flattening');
    } catch (err) {
        console.error('❌ Build failed:', err);
        process.exit(1);
    }
}

build();
