const fs = require('fs');
let file = fs.readFileSync('components/Slider.tsx', 'utf8');

file = file.replace(
    /if \(window\.innerWidth < 768 && trackRef\.current && timelineRef\.current\) \{/g,
    `if (typeof window !== "undefined" && window.innerWidth < 768 && trackRef.current && timelineRef.current) {
                console.log("Snapping on mobile! index:", index);`
);
file = file.replace(
    /const proxy = \{ time: tl\.totalTime\(\) \};/g,
    `const proxy = { time: tl.totalTime() };
                    console.log("tl.totalTime:", tl.totalTime(), "deltaX:", deltaX, "p:", p);`
);

fs.writeFileSync('components/Slider.tsx', file);
