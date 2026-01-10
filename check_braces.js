const fs = require('fs');
const filePath = 'c:\\Users\\viken\\Desktop\\Fifa\\script.js';
console.log('Reading file:', filePath);
try {
    const code = fs.readFileSync(filePath, 'utf8');
    console.log('File read, length:', code.length);

    let open = 0;
    let stack = [];

    for (let i = 0; i < code.length; i++) {
        const char = code[i];
        if (char === '{') {
            open++;
            stack.push(i);
        } else if (char === '}') {
            open--;
            if (open < 0) {
                console.error(`Error: Extra closing brace at position ${i}`);
                // Print context
                console.log(code.substring(Math.max(0, i - 50), Math.min(code.length, i + 10)));
                process.exit(1);
            }
            stack.pop();
        }
    }

    if (open !== 0) {
        console.error(`Error: Unclosed braces. Count: ${open}`);
        console.log('Unclosed brace positions:', stack.slice(-5));
        process.exit(1);
    } else {
        console.log('Success: Braces are balanced.');
    }
} catch (e) {
    console.error('Error:', e.message);
}
