import { useEffect, useState } from 'react';

export default function CollabReactions({ socket }) {
  const [activeReactions, setActiveReactions] = useState([]);

  useEffect(() => {
    if (!socket) return undefined;

    const handleIncomingReaction = (reaction) => {
      const id = reaction.id || `${Date.now()}-${Math.random()}`;
      const randomLeft = 15 + Math.random() * 70; // 15% to 85% width
      const randomDrift = (Math.random() - 0.5) * 80; // -40px to +40px

      const newReaction = {
        ...reaction,
        id,
        left: `${randomLeft}%`,
        drift: `${randomDrift}px`,
      };

      setActiveReactions((prev) => [...prev.slice(-15), newReaction]);

      // Remove after 2.6 seconds
      setTimeout(() => {
        setActiveReactions((prev) => prev.filter((r) => r.id !== id));
      }, 2600);
    };

    socket.on('room:reaction', handleIncomingReaction);
    return () => socket.off('room:reaction', handleIncomingReaction);
  }, [socket]);

  return (
    <div className="collab-reaction-cannon" aria-hidden="true">
      {activeReactions.map((r) => (
        <div
          key={r.id}
          className="collab-floating-emoji"
          style={{
            left: r.left,
            '--drift-x': r.drift,
          }}
        >
          {r.emoji}
        </div>
      ))}
    </div>
  );
}
