"use client";

import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { navigation } from "@/lib/content";

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  return <header className="site-header" onKeyDown={e => {
    if (open && e.key === "Escape") {
      setOpen(false);
      document.getElementById("nav-toggle")?.focus();
    }
  }}>
    <a className="wordmark" href="#home" aria-label="BhashaCare home">BhashaCare<span>+</span></a>
    <button type="button" id="nav-toggle" className="nav-toggle" aria-expanded={open} aria-controls="main-nav" aria-label={open ? "Close navigation" : "Open navigation"} onClick={() => setOpen(!open)}>
      {open ? <X /> : <Menu />}
    </button>
    <nav id="main-nav" className={open ? "main-nav is-open" : "main-nav"} aria-label="Main navigation" onClick={() => setOpen(false)}>
      {navigation.map(item => <a href={"#" + item.id} key={item.id}>{item.label}</a>)}
      <Button asChild><a href="#contact">Contact us</a></Button>
    </nav>
  </header>;
}
