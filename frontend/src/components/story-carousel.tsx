"use client";

import { useState } from "react";
import { stories } from "@/lib/content";

export function StoryCarousel() {
  const [active, setActive] = useState(0);
  return <div className="story-reader">
    <div aria-live="polite" aria-atomic="true">
      <blockquote>“{stories[active].quote}”</blockquote>
      <p className="story-credit">{stories[active].service} <span aria-hidden="true">/</span> Illustrative patient story</p>
    </div>
    <div className="story-controls" role="group" aria-label="Choose a patient story">
      {stories.map((story, i) => <button key={story.service} type="button" aria-label={"Read " + story.service + " story"} aria-pressed={i === active} onClick={() => setActive(i)}><span /></button>)}
    </div>
  </div>;
}
