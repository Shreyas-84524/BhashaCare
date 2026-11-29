# BhashaCare design

BhashaCare is a responsive family-healthcare demo based on the supplied clinic landing-page reference. The page guides visitors from a family consultation photograph through services and specialists to an appointment request.

## Page composition

| Section | Design and behavior |
| --- | --- |
| Header | A compact BhashaCare+ wordmark shares a muted blue-gray bar with section links and a pill-shaped contact link. On narrow screens a menu button reveals the same links. |
| Hero | The family portrait fills the left side. A dark lower gradient holds the white caption and care badge. A large, right-aligned headline and a dark appointment panel occupy the right side. |
| About | Three staggered tiles show counts represented on the page. A team photograph and short introduction sit below the section heading. |
| Services | Six overlapping cards cover the digital health tools. Image and text placement alternate across teal and slate-blue surfaces. Footer links target individual cards. |
| Stories | A CSS illustration of a medical folder accompanies 24 digital-care stories. The active story advances every five seconds and uses a timed progress line, while inactive stories use circular selectors. Selecting any story restarts its five-second timer. |
| Team | Four portrait cutouts sit above centered names and specialties. Profiles are illustrative. |
| Contact and footer | A second instance of the appointment form sits over a clinician banner. Section links, service links, and an oversized wordmark close the page. |

## Visual system

| Element | Specification |
| --- | --- |
| Page surface | Cool white, `#F6FBFB` |
| Primary actions | Deep teal, `#103E40`, with light text |
| Form actions | Pale sky blue, `#A1CFDF`, with dark text |
| Typography | Locally bundled variable DM Sans. Large headings use a compact line height and slightly tighter tracking. |
| Shape | Full-viewport page surface, softly asymmetric stat tiles, pill links, portrait cards, and gently sloped form tops |
| Photography | Crops from the supplied design and six generated digital-health photographs live in `public/images`. Page copy, controls, and cards are rendered in HTML. |

## Responsive and accessible behavior

At widths of 680px and below, the hero stacks its headline, portrait, and form. Service images sit above their descriptions, the team grid has two columns, and the footer wraps. Between 681px and 900px, the hero gives its form more horizontal space.

Navigation uses section anchors and includes a skip link. The mobile menu supports Escape. Forms have visible labels, native email and date controls, a pending state, inline errors, and a success receipt. Story selection uses real buttons and a polite live region. Reduced-motion preferences disable smooth scrolling.

## Demo content

Use sample details when trying either form. A successful submission creates a local request reference. The demo has no clinic scheduling, email delivery, or patient-record integration.
