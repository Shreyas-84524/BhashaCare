"use client";

import { useEffect, useState } from "react";
import { stories } from "@/lib/content";

const storyDuration = 5000;

export function StoryCarousel() {
  const [active, setActive] = useState(0);
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setActive(current => (current + 1) % stories.length);
    }, storyDuration);
    return () => window.clearTimeout(timer);
  }, [active, cycle]);

  function selectStory(index: number) {
    setActive(index);
    setCycle(current => current + 1);
  }

  return <div className="story-reader">
    <div aria-live="polite" aria-atomic="true">
      <blockquote>“{stories[active].quote}”</blockquote>
      <p className="story-credit">{stories[active].service}</p>
    </div>
    <div className="story-controls" role="group" aria-label="Choose a patient story">
      {stories.map((story, index) => {
        const current = index === active;
        return <button
          key={story.id}
          type="button"
          aria-label={`Story ${index + 1} of ${stories.length}: ${story.service}`}
          aria-pressed={current}
          onClick={() => selectStory(index)}
        >
          {current
            ? <span className="story-progress" aria-hidden="true"><span key={`${active}-${cycle}`} /></span>
            : <span className="story-dot" aria-hidden="true" />}
        </button>;
      })}
    </div>
  </div>;
}
