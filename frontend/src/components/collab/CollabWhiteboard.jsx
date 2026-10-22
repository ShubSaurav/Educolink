import { useEffect, useRef, useState, useCallback } from 'react';
import {
  IoBrushOutline,
  IoColorPaletteOutline,
  IoTrashOutline,
  IoDownloadOutline,
  IoRemoveOutline,
} from 'react-icons/io5';

const COLOR_PALETTE = ['#0f172a', '#7c6fe0', '#00d4b8', '#f59e0b', '#ef4444', '#ffffff'];

export default function CollabWhiteboard({ socket, roomId }) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef({ x: 0, y: 0 });

  const [tool, setTool] = useState('pen'); // 'pen' | 'highlighter' | 'eraser'
  const [brushColor, setBrushColor] = useState('#7c6fe0');
  const [brushSize, setBrushSize] = useState(4);

  // Resize canvas to match container
  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    // Save current content before resize
    const prevData = canvas.toDataURL();
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;

    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.src = prevData;
    img.onload = () => {
      ctx.drawImage(img, 0, 0);
    };
  }, []);

  useEffect(() => {
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    return () => window.removeEventListener('resize', resizeCanvas);
  }, [resizeCanvas]);

  const drawSegment = useCallback((from, to, toolType, color, size) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (toolType === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = size * 4;
    } else if (toolType === 'highlighter') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = size * 3;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = color;
      ctx.globalAlpha = 1.0;
      ctx.lineWidth = size;
    }

    ctx.stroke();
    ctx.globalAlpha = 1.0;
    ctx.globalCompositeOperation = 'source-over';
  }, []);

  // Listen to remote strokes from socket
  useEffect(() => {
    if (!socket) return undefined;

    const handleRemoteStroke = (stroke) => {
      if (!stroke) return;
      drawSegment(stroke.from, stroke.to, stroke.tool, stroke.color, stroke.size);
    };

    const handleRemoteClear = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };

    socket.on('room:whiteboard:stroke', handleRemoteStroke);
    socket.on('room:whiteboard:clear', handleRemoteClear);

    return () => {
      socket.off('room:whiteboard:stroke', handleRemoteStroke);
      socket.off('room:whiteboard:clear', handleRemoteClear);
    };
  }, [socket, drawSegment]);

  const getCanvasCoords = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  };

  const handlePointerDown = (e) => {
    isDrawingRef.current = true;
    lastPointRef.current = getCanvasCoords(e);
  };

  const handlePointerMove = (e) => {
    if (!isDrawingRef.current) return;
    const currentPoint = getCanvasCoords(e);

    drawSegment(lastPointRef.current, currentPoint, tool, brushColor, brushSize);

    // Emit to other peers
    if (socket?.connected) {
      socket.emit('room:whiteboard:stroke', {
        from: lastPointRef.current,
        to: currentPoint,
        tool,
        color: brushColor,
        size: brushSize,
      });
    }

    lastPointRef.current = currentPoint;
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (socket?.connected) {
      socket.emit('room:whiteboard:clear');
    }
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `educolink-board-${roomId || 'session'}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="collab-whiteboard-stage">
      <div className="collab-wb-toolbar">
        <div className="collab-wb-tools">
          <button
            className={`collab-wb-btn ${tool === 'pen' ? 'active' : ''}`}
            onClick={() => setTool('pen')}
            title="Pen"
          >
            <IoBrushOutline />
          </button>
          <button
            className={`collab-wb-btn ${tool === 'highlighter' ? 'active' : ''}`}
            onClick={() => setTool('highlighter')}
            title="Highlighter"
          >
            <IoColorPaletteOutline />
          </button>
          <button
            className={`collab-wb-btn ${tool === 'eraser' ? 'active' : ''}`}
            onClick={() => setTool('eraser')}
            title="Eraser"
          >
            <IoRemoveOutline />
          </button>

          <div className="collab-wb-colors">
            {COLOR_PALETTE.map((c) => (
              <div
                key={c}
                className={`collab-wb-color-dot ${brushColor === c && tool !== 'eraser' ? 'active' : ''}`}
                style={{ background: c }}
                onClick={() => {
                  setBrushColor(c);
                  if (tool === 'eraser') setTool('pen');
                }}
              />
            ))}
          </div>
        </div>

        <div className="collab-wb-tools">
          <button className="collab-wb-btn" onClick={handleClear} title="Clear Whiteboard">
            <IoTrashOutline />
          </button>
          <button className="collab-wb-btn" onClick={handleDownload} title="Download Drawing">
            <IoDownloadOutline />
          </button>
        </div>
      </div>

      <div className="collab-wb-canvas-wrap" ref={containerRef}>
        <canvas
          ref={canvasRef}
          onMouseDown={handlePointerDown}
          onMouseMove={handlePointerMove}
          onMouseUp={handlePointerUp}
          onMouseLeave={handlePointerUp}
          onTouchStart={handlePointerDown}
          onTouchMove={handlePointerMove}
          onTouchEnd={handlePointerUp}
        />
      </div>
    </div>
  );
}
