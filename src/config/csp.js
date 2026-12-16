// Content-Security-Policy for the website that this server also serves.
// It tells the browser where scripts, styles, images and fonts may come from,
// so injected code from another site is not allowed to run.
//
// Everything is "self" (this server) except:
//  - Cloudinary, where product photos uploaded by the admin are stored
//  - data: and blob: images (photo previews in the admin form)
//  - inline styles, which the UI libraries use for animations
export const buildCspDirectives = () => {
    const directives = {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "blob:", "https://res.cloudinary.com"],
      fontSrc: ["'self'", "data:"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
    };
  
    // Makes the browser use https for everything. Only right on the live
    // site: on http://localhost it would break the page.
    if (process.env.NODE_ENV === "production") {
      directives.upgradeInsecureRequests = [];
    }
  
    return directives;
  };