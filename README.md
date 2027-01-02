# ▶️ ViewTube


## Introduction
Welcome to **ViewTube**! This project is a tribute to YouTube, capturing its essence while integrating my enhancements. It stands as the capstone project of my coding boot camp, marking both the culmination of my initial journey into software development and the beginning of a deep-seated passion for building software. Built from the ground up, it demonstrates my evolution as a developer, featuring user authentication, video playback, commenting, and more, utilizing Ruby on Rails, React-Redux, and PostgreSQL.

## Maintenance (January 2027)

ViewTube remains my first coding bootcamp project: its Rails/React architecture and original look tell the story of where I started. Maintenance restores it on supported runtimes, keeps dependencies and security fixes current, and improves usability without turning it into a different application.

## Run locally

Use Ruby **3.4.13**, Bundler **2.6.9**, Node **22.24.0**, and a running PostgreSQL
server. The restored app uses Rails 8.1 and binds to your own computer.
Use a fresh clone and synthetic local sample data. This is a development/demo setup, not a publicly hardened service.

1. Install the pinned runtimes with your version managers. For example, with
   rbenv and nvm configured in your shell:

   ```sh
   rbenv install -s 3.4.13
   gem install bundler -v 2.6.9
   nvm install
   nvm use
   ruby -v
   node -v
   ```

2. Start PostgreSQL and make sure your local PostgreSQL role can create
   databases. Use `pg_isready` to check that the server is running. With a
   local PostgreSQL install, the default configuration uses your operating
   system username and creates `viewtube_development` and `viewtube_test`.
   For a TCP server, set `VIEWTUBE_DEVELOPMENT_DATABASE_URL` and
   `VIEWTUBE_TEST_DATABASE_URL` separately and point them at two distinct
   local databases. Always use a dedicated database for tests.

3. Install dependencies, build JavaScript, and load the sample clip:

   ```sh
   bin/setup
   ```

   The sample is a two-second synthetic WebM clip stored on disk via
   Active Storage. Setup can be run again and preserves existing records.
   No AWS account or Rails master key is required for local use.

4. Run the smoke tests and then start the server:

   ```sh
   DISABLE_SPRING=1 bundle exec bin/rails test
   bin/dev
   ```

   Visit [http://127.0.0.1:3000](http://127.0.0.1:3000) in Chrome. Play
   **ViewTube sample clip** and search for `sample`. Create a throwaway
   local account to test signing out, signing back in, uploading, commenting,
   and liking. You can reuse `test/fixtures/files/viewtube-sample.webm`
   for the upload with a new title.

   After initial setup, start with `bin/dev` from the repository root. It rebuilds
   JavaScript at launch so a Git pull cannot leave the app serving an old bundle.
   It does not install dependencies, migrate, or seed a database. Re-run `bin/setup`
   only when dependencies change or when you intentionally want to prepare a new
   local DB.
   If port 3000 is busy, use `PORT=3001 bin/dev`.

   The script respects `VIEWTUBE_DEVELOPMENT_DATABASE_URL` from your shell. If
   you configured a dedicated database for this checkout earlier, keep using that
   same URL rather than accidentally opening a fresh default database. Use the
   separate `VIEWTUBE_TEST_DATABASE_URL` for tests; never point both at the same
   database. No credentials belong in Git.

   While the server is running, rebuild JavaScript manually with `npm run build`
   after editing the frontend, or use `npm start` in a separate terminal to watch
   for changes.

## Dependency verification

After setup, run the Rails tests and, optionally, the browser smoke test:

```sh
npx playwright install --only-shell chromium
npm test
npm audit --audit-level=low
gem install bundler-audit -v 0.9.3 --no-document
bundle-audit check --update
```

The browser smoke test executes the production React bundle against synthetic API fixtures. Rails integration tests exercise the actual database and storage APIs separately. These audits cover known dependency advisories; they do not establish that the application is safe to expose publicly.

## Live Demo

The original Heroku deployment has been retired. The maintained
[ViewTube demo](https://viewtube-demo.onrender.com) runs on free hosting
and may take about a minute to wake up. Public browsing/playback is available;
interactive testing requires credentials from the project owner when enabled.
See the [free-tier deployment guide](docs/deploy-demo.md).
The original interactive features remain available in the local app.

## Architecture
Dive deeper into the architecture and original features through the wiki:
- [ViewTube Schema](https://github.com/jjcazel/ViewTube/wiki/ViewTube-Schema)
- [Sample State](https://github.com/jjcazel/ViewTube/wiki/Sample-State)
- [Frontend Routes](https://github.com/jjcazel/ViewTube/wiki/Frontend-Routes)
- [Backend Routes](https://github.com/jjcazel/ViewTube/wiki/Backend-Routes)

## Core Features

### User Authentication
Implemented robust user creation and authentication, leveraging Bcrypt for secure password handling and session management.

### Video Playback & Storage
Developed a video playback feature that originally used AWS S3 for hosting, enabling users to upload, store, and view content. The maintained local app uses Active Storage on disk; the public preview uses a bundled sample and supports restricted tester uploads using private S3-compatible object storage.

### Interactive User Interface
Crafted a highly interactive UI, closely mirroring Google's sign-in and account creation forms, to provide a familiar and intuitive user experience.

### Video Search
Built a dynamic search functionality, allowing users to discover videos by titles or descriptions, enhancing content discoverability.

The following is the original in-memory search implementation from the bootcamp project. The maintained implementation uses parameterized database queries.

```ruby
def search_scores(search_params)
  search_words = search_params.downcase.split(' ')
  scores = {}

  @videos.each do |video|
    score = 0
    title = video.title.downcase
    desc = video.description.downcase

    search_words.each { |word| score += 1 if title.include?(word) || desc.include?(word) }
    scores[video.id] = score
  end

  scores
end
                    
```
### User Interface
I made a great effort to clone the Google sign-in and account creation forms as closely as I could, paying meticulous attention to every detail. My CSS skills greatly improved throughout this project and I feel more confident styling UIs now. Take a look!

![signin](/app/assets/images/ViewTube_signin_450p.png) 
![Google signin](/app/assets/images/Google_sign_450p.png)

## Additional Highlights

- Enabled users to **comment on videos** and **express their reactions** through likes/dislikes, fostering a vibrant community interaction.
- **Optimized CSS styling** to create a clean and modern design, ensuring a pleasant browsing experience.

## Conclusion

ViewTube represents a significant milestone in my journey as a developer, encapsulating the skills and knowledge I've gained. It's a platform built with dedication to enhance user engagement and content sharing. I invite you to explore ViewTube and share your feedback!

