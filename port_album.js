const fs = require('fs');

const SCRIPT_PATH = 'c:\\Users\\viken\\Desktop\\Fifa\\script.js';
const SCRIPT1_PATH = 'c:\\Users\\viken\\Desktop\\Fifa\\script1.js';
const MARKER_START = '// --- STICKER ALBUM LOGIC ---';
const MARKER_END = '// Init Logic';

try {
    let s1 = fs.readFileSync(SCRIPT1_PATH, 'utf8');

    // Check for UTF-16 LE (if lots of nulls or fail to find marker)
    if (s1.indexOf('STICKER ALBUM LOGIC') === -1) {
        console.log('Use UTF-16 LE fallback...');
        s1 = fs.readFileSync(SCRIPT1_PATH, 'utf16le');
    }

    console.log('Script1 Header:', s1.substring(0, 100).replace(/\0/g, '\\0'));
    console.log('Script1 Length:', s1.length);

    // Fallback to simple indexOf to debug regex failure
    const simpleIndex = s1.indexOf('STICKER ALBUM LOGIC');
    console.log('Simple indexOf "STICKER ALBUM LOGIC":', simpleIndex);

    const s = fs.readFileSync(SCRIPT_PATH, 'utf8');

    // Use Regex to find positions robustly ignoring extra spaces
    const regexStart = /STICKER ALBUM LOGIC/i; // Simplified Regex for now
    const regexEnd = /Init Logic/i;

    const matchS1Start = s1.match(regexStart);
    const matchS1End = s1.match(regexEnd);

    if (!matchS1Start || !matchS1End) {
        throw new Error('Markers not found in script1.js' +
            (matchS1Start ? '' : ' [Start Missing]') +
            (matchS1End ? '' : ' [End Missing]'));
    }

    const s1Start = matchS1Start.index;
    const s1End = matchS1End.index;

    // Validate order
    if (s1End <= s1Start) throw new Error('script1.js: End marker appears before Start marker');

    const albumLogic = s1.substring(s1Start, s1End);
    console.log(`Extracted ${albumLogic.length} chars from script1.js`);

    // Replace in script.js
    const matchSStart = s.match(regexStart);
    // Find End marker strictly AFTER start
    // We slice the string from start to search for end
    if (!matchSStart) throw new Error('Start marker not found in script.js');

    const sStart = matchSStart.index;
    const remainder = s.substring(sStart);
    const matchSEnd = remainder.match(regexEnd);

    if (!matchSEnd) throw new Error('End marker not found in script.js after Start marker');

    const sEnd = sStart + matchSEnd.index;

    const newScript = s.substring(0, sStart) + albumLogic + "\n    " + s.substring(sEnd);

    // Backup first
    fs.writeFileSync(SCRIPT_PATH + '.bak_port', s);
    fs.writeFileSync(SCRIPT_PATH, newScript);

    console.log('Successfully ported album logic!');

} catch (err) {
    console.error('Error Stack:', err.stack);
    console.error('Error Message:', err.message);
}
