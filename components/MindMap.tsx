import React, { useState, useEffect, useMemo } from 'react';
import { MindMapData } from '../types';

interface Node {
  id: string;
  label: string;
  x: number;
  y: number;
  level: number;
}

interface Edge {
  id: string;
  source: string;
  target: string;
}

const MindMap: React.FC<{ data: MindMapData }> = ({ data }) => {
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const { nodes, edges, width, height, offsetX, offsetY, nodeMap } = useMemo(() => {
    const nodes: Node[] = [];
    const edges: Edge[] = [];

    // Responsive layout constants
    const H_SPACING = isMobile ? 120 : 200;
    const V_SPACING = isMobile ? 60 : 80;
    const SUBPOINT_V_SPACING = isMobile ? 45 : 60;
    const CANVAS_PADDING = 50;

    // Center Main Idea
    const mainNode: Node = { id: 'main', label: data.mainIdea, x: 0, y: 0, level: 0 };
    nodes.push(mainNode);

    // Layout Branches
    const totalHeight = data.branches.reduce((acc, branch) => acc + (branch.subpoints.length + 1) * V_SPACING, 0);
    let currentY = -totalHeight / 2;

    data.branches.forEach((branch, branchIndex) => {
      const branchId = `b${branchIndex}`;
      const branchNode: Node = {
        id: branchId,
        label: branch.title,
        x: H_SPACING,
        y: currentY + V_SPACING,
        level: 1,
      };
      nodes.push(branchNode);
      edges.push({ id: `main-${branchId}`, source: 'main', target: branchId });

      currentY += V_SPACING;

      // Layout Subpoints
      branch.subpoints.forEach((subpoint, subpointIndex) => {
        const subpointId = `${branchId}-s${subpointIndex}`;
        nodes.push({
          id: subpointId,
          label: subpoint,
          x: H_SPACING * 2,
          y: currentY + SUBPOINT_V_SPACING,
          level: 2,
        });
        edges.push({ id: `${branchId}-${subpointId}`, source: branchId, target: subpointId });
        currentY += SUBPOINT_V_SPACING;
      });

      currentY += V_SPACING / 2;
    });

    const nodeMap = new Map(nodes.map(n => [n.id, n]));
    
    const allX = nodes.map(n => n.x);
    const allY = nodes.map(n => n.y);
    const minX = Math.min(...allX);
    const maxX = Math.max(...allX);
    const minY = Math.min(...allY);
    const maxY = Math.max(...allY);

    const width = maxX - minX + H_SPACING + CANVAS_PADDING * 2;
    const height = maxY - minY + V_SPACING + CANVAS_PADDING * 2;
    const offsetX = -minX + CANVAS_PADDING;
    const offsetY = -minY + CANVAS_PADDING;

    return { nodes, edges, width, height, offsetX, offsetY, nodeMap };
  }, [data, isMobile]);

  const nodeColor = (level: number) => {
    if (level === 0) return 'bg-[#FFFACD] shadow-yellow-200/50'; // Banana Yellow
    if (level === 1) return 'bg-[#E6E6FA] shadow-purple-200/50'; // Lavender
    return 'bg-white shadow-gray-200/50';
  };

  const nodeTextStyles = (level: number) => {
    if (level === 0) return 'text-base md:text-xl font-bold';
    if (level === 1) return 'text-sm md:text-base font-semibold';
    return 'text-xs md:text-sm';
  };

  return (
    <div className="w-full h-full overflow-auto p-4">
      <svg width={width} height={height} className="absolute top-0 left-0">
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5"
              markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#D1D5DB" />
          </marker>
        </defs>
        {edges.map(edge => {
          const sourceNode = nodeMap.get(edge.source);
          const targetNode = nodeMap.get(edge.target);
          if (!sourceNode || !targetNode) return null;
          const H_SPACING_CURVE = isMobile ? 120 : 200;
          return (
            <path
              key={edge.id}
              d={`M ${sourceNode.x + offsetX} ${sourceNode.y + offsetY} C ${sourceNode.x + offsetX + H_SPACING_CURVE / 2} ${sourceNode.y + offsetY}, ${targetNode.x + offsetX - H_SPACING_CURVE / 2} ${targetNode.y + offsetY}, ${targetNode.x + offsetX} ${targetNode.y + offsetY}`}
              stroke="#D1D5DB"
              strokeWidth="2"
              fill="none"
            />
          );
        })}
      </svg>
      <div className="relative" style={{ width, height }}>
        {nodes.map(node => (
          <div
            key={node.id}
            className={`absolute p-2 md:p-4 rounded-lg md:rounded-xl shadow-lg transition-all duration-500 transform -translate-x-1/2 -translate-y-1/2 text-center text-gray-700 max-w-[120px] md:max-w-xs ${nodeColor(node.level)} ${nodeTextStyles(node.level)}`}
            style={{ left: node.x + offsetX, top: node.y + offsetY }}
          >
            {node.label}
          </div>
        ))}
      </div>
    </div>
  );
};

export default MindMap;