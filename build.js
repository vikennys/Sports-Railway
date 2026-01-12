/**
 * Build Script - Minification & Obfuscation
 * 
 * This script creates a production-ready build with:
 * - JavaScript minification and obfuscation
 * - CSS minification
 * - HTML minification
 * 
 * Output goes to /dist folder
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

// Files to process
const JS_FILES = ['script.js', 'utils/ux.js'];
const CSS_FILES = ['style.css', 'views.css', 'album.css', 'tactics.css', 'match_detail.css', 'lineup_styles.css', 'share.css', 'tabs.css'];
const HTML_FILES = ['index.html'];
const COPY_FILES = ['server.js', 'package.json', 'pitch_board.png', 'vercel.json'];
const COPY_DIRS = ['middleware'];

console.log('🔨 Build started...\n');

// Create dist directory
if (fs.existsSync(DIST_DIR)) {
    fs.rmSync(DIST_DIR, { recursive: true });
}
fs.mkdirSync(DIST_DIR);
fs.mkdirSync(path.join(DIST_DIR, 'utils'), { recursive: true });

// Obfuscation options (lighter settings for better size)
const obfuscatorOptions = {
    compact: true,
    controlFlowFlattening: false, // Disabled - adds too much size
    deadCodeInjection: false, // Disabled - adds too much size
    debugProtection: false,
    disableConsoleOutput: false,
    identifierNamesGenerator: 'hexadecimal',
    log: false,
    numbersToExpressions: false,
    renameGlobals: false,
    selfDefending: false,
    simplify: true,
    splitStrings: false, // Disabled - adds size
    stringArray: true,
    stringArrayCallsTransform: false,
    stringArrayEncoding: [], // No encoding - smaller size
    stringArrayIndexShift: true,
    stringArrayRotate: true,
    stringArrayShuffle: true,
    stringArrayWrappersCount: 1,
    stringArrayWrappersChainedCalls: false,
    stringArrayWrappersType: 'variable',
    stringArrayThreshold: 0.5,
    transformObjectKeys: false,
    unicodeEscapeSequence: false
};

// Process JavaScript files
async function processJS() {
    console.log('📦 Processing JavaScript...');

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
                    drop_console: false, // Keep console for debugging
                    drop_debugger: true,
                    passes: 2
                },
                mangle: true,
                format: {
                    comments: false
                }
            });

            // Step 2: Obfuscate
            const obfuscated = JavaScriptObfuscator.obfuscate(minified.code, obfuscatorOptions);

            // Ensure output directory exists
            const outputDir = path.dirname(outputPath);
            if (!fs.existsSync(outputDir)) {
                fs.mkdirSync(outputDir, { recursive: true });
            }

            fs.writeFileSync(outputPath, obfuscated.getObfuscatedCode());

            const newSize = Buffer.byteLength(obfuscated.getObfuscatedCode(), 'utf8');
            const reduction = ((1 - newSize / originalSize) * 100).toFixed(1);
            console.log(`   ✅ ${file}: ${(originalSize / 1024).toFixed(0)}KB → ${(newSize / 1024).toFixed(0)}KB (${reduction}% reduction)`);
        } catch (err) {
            console.log(`   ❌ Error processing ${file}:`, err.message);
        }
    }
}

// Process CSS files
async function processCSS() {
    console.log('🎨 Processing CSS...');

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
        console.log(`   ✅ ${file}: ${(originalSize / 1024).toFixed(0)}KB → ${(newSize / 1024).toFixed(0)}KB (${reduction}% reduction)`);
    }
}

// Process HTML files
async function processHTML() {
    console.log('📄 Processing HTML...');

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
            console.log(`   ✅ ${file}: ${(originalSize / 1024).toFixed(0)}KB → ${(newSize / 1024).toFixed(0)}KB (${reduction}% reduction)`);
        } catch (err) {
            console.log(`   ❌ Error processing ${file}:`, err.message);
        }
    }
}

// Copy other files
function copyFiles() {
    console.log('📋 Copying other files...');

    for (const file of COPY_FILES) {
        const inputPath = path.join(__dirname, file);
        const outputPath = path.join(DIST_DIR, file);

        if (fs.existsSync(inputPath)) {
            fs.copyFileSync(inputPath, outputPath);
            console.log(`   ✅ Copied ${file}`);
        }
    }

    for (const dir of COPY_DIRS) {
        const inputPath = path.join(__dirname, dir);
        const outputPath = path.join(DIST_DIR, dir);

        if (fs.existsSync(inputPath)) {
            fs.cpSync(inputPath, outputPath, { recursive: true });
            console.log(`   ✅ Copied ${dir}/`);
        }
    }
}

// Main build
async function build() {
    const startTime = Date.now();

    try {
        await processJS();
        await processCSS();
        await processHTML();
        copyFiles();

        const duration = ((Date.now() - startTime) / 1000).toFixed(1);
        console.log(`\n✨ Build completed in ${duration}s`);
        console.log(`📁 Output: ${DIST_DIR}`);
        console.log('\n💡 To deploy, upload the /dist folder to your server');
    } catch (err) {
        console.error('❌ Build failed:', err);
        process.exit(1);
    }
}

build();
