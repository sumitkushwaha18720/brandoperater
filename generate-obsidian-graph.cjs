const fs = require('fs');
const path = require('path');

const graphPath = path.join(__dirname, 'graphify-out', 'graph.json');
const outDir = path.join(__dirname, 'vault', 'Graphify_Index');

if (!fs.existsSync(graphPath)) {
    console.error("graph.json not found!");
    process.exit(1);
}

const data = JSON.parse(fs.readFileSync(graphPath, 'utf8'));

// Create a map to easily look up nodes
const nodes = {};
data.nodes.forEach(n => {
    // Sanitize filename
    const safeName = n.id.replace(/[^a-zA-Z0-9_-]/g, '_');
    nodes[n.id] = { ...n, safeName, outgoing: [], incoming: [] };
});

// Map edges
data.edges.forEach(e => {
    if (nodes[e.source] && nodes[e.target]) {
        nodes[e.source].outgoing.push({ target: e.target, relation: e.relation });
        nodes[e.target].incoming.push({ source: e.source, relation: e.relation });
    }
});

// Write markdown files
Object.values(nodes).forEach(node => {
    const filePath = path.join(outDir, `${node.safeName}.md`);
    let content = `# ${node.label}\n\n`;
    content += `**ID:** \`${node.id}\`\n`;
    content += `**Source File:** [[${node.sourceFile}]]\n`;
    content += `**Location:** \`${node.sourceLocation}\`\n\n`;
    
    if (node.outgoing.length > 0) {
        content += `## Outgoing Relations\n`;
        node.outgoing.forEach(out => {
            const targetNode = nodes[out.target];
            content += `- **${out.relation}** -> [[${targetNode.safeName}]] (${targetNode.label})\n`;
        });
        content += `\n`;
    }

    if (node.incoming.length > 0) {
        content += `## Incoming Relations\n`;
        node.incoming.forEach(inc => {
            const sourceNode = nodes[inc.source];
            content += `- **${inc.relation}** from [[${sourceNode.safeName}]] (${sourceNode.label})\n`;
        });
    }

    fs.writeFileSync(filePath, content);
});

console.log(`Generated ${Object.keys(nodes).length} markdown files in the Obsidian vault.`);
