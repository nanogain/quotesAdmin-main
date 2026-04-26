import express from 'express';
import mysql from 'mysql2/promise';
import bcrypt from 'bcrypt';
import session from 'express-session';
const app = express();
app.set('view engine', 'ejs');
app.use(express.static('public'));

//for Express to get values using the POST method
app.use(express.urlencoded({ extended: true }));

//setting up database connection pool, replace values in red
const pool = mysql.createPool({
   host: "co28d739i4m2sb7j.cbetxkdyhwsb.us-east-1.rds.amazonaws.com",
   user: "optcegkegx4zwale",
   password: "zd5n2ryce4v0w2eg",
   database: "p17ravaw5bv3n9cb",
   connectionLimit: 10,
   waitForConnections: true
});
//routes
app.get('/', (req, res) => {
   res.render('home.ejs')
});

//setting sessions
app.set('trust proxy', 1) // trust first proxy
app.use(session({
   secret: 'keyboard cat',
   resave: false,
   saveUninitialized: true
   //   cookie: { secure: true }
}))

app.get('/login', (req, res) => {
   res.render('login.ejs')
});

app.get('/logout', (req, res) => {
   req.session.destroy();
   res.redirect("/");
});

app.post('/loginProcess', async (req, res) => {
   //    let username = req.body.username;
   //    let password = req.body.password;
   let { username, password } = req.body;
   console.log(username + ": " + password);

   let hashedPassword = "";

   let sql = `SELECT *
              FROM admin
              WHERE username = ?`;
   const [rows] = await pool.query(sql, [username]);

   if (rows.length > 0) { //username was found in the database
      hashedPassword = rows[0].password;
   }

   const match = await bcrypt.compare(password, hashedPassword);

   if (match) {
      req.session.authenticated = true;
      req.session.fullName = rows[0].firstName + " " + rows[0].lastName;
      res.render('home.ejs');
   } else {
      let loginError = "Wrong Credentials! Try again!"
      res.render('login.ejs', { loginError });
   }
});

function isUserAuthenticated(req, res, next) {
   if (req.session.authenticated) {
      next();
   } else {
      res.redirect("/");
   }
}

app.get('/authors', async (req, res) => {
   let sql = `SELECT authorId, firstName, lastName
              FROM authors
              ORDER BY lastName`;
   const [authors] = await pool.query(sql);
   console.log(authors);
   res.render('authors.ejs', { authors })
});

app.get('/quotes', async (req, res) => {
   let sql = `SELECT quote, quoteId
              FROM quotes
              ORDER BY quote`;
   const [quotes] = await pool.query(sql);
   console.log(quotes);
   let authorSql = `SELECT firstName, lastName, authorId
              FROM authors
              ORDER BY firstName`;
   const [authors] = await pool.query(authorSql);

   res.render('quote.ejs', { quotes, authors })
});

app.get('/deleteAuthor', isUserAuthenticated, async (req, res) => {
   let authorId = req.query.authorId;
   let sql = `DELETE FROM authors WHERE authorId = ?`;
   let sqlParams = [authorId];
   const [rows] = await pool.query(sql, sqlParams);
   res.redirect('/authors')

});

app.get('/deleteQuote', isUserAuthenticated, async (req, res) => {
   let quoteId = req.query.quoteId;
   let sql = `DELETE FROM quotes WHERE quoteId = ?`;
   let sqlParams = [quoteId];
   const [rows] = await pool.query(sql, sqlParams);
   res.redirect('/quotes')

});

//Displays the form to update an existing author
app.get('/updateAuthor', isUserAuthenticated, async (req, res) => {
   let authorId = req.query.authorId;
   let sql = `SELECT *, firstName, lastName, DATE_FORMAT(dob, '%Y-%m-%d') ISOdob, DATE_FORMAT(dod, '%Y-%m-%d') ISOdod
              FROM authors
              WHERE authorId = ?`;
   const [authorInfo] = await pool.query(sql, [authorId]);
   res.render('updateAuthor.ejs', { authorInfo })
});

app.get('/updateQuote', isUserAuthenticated, async (req, res) => {
   let quoteId = req.query.quoteId;
   let sql = `SELECT * FROM quotes WHERE quoteId = ?`;
   const [quoteInfo] = await pool.query(sql, [quoteId]);
   let authorsql = `SELECT authorId, firstName, lastName FROM authors`;
   const [authorsList] = await pool.query(authorsql);
   res.render('updateQuote.ejs', { quoteInfo, authorsList })
});

app.post('/updateAuthor', isUserAuthenticated, async (req, res) => {
   let firstName = req.body.firstName;
   let lastName = req.body.lastName;
   let dob = req.body.dob;
   let sex = req.body.sex;
   let authorId = req.body.authorId;
   let bio = req.body.bio;

   let sql = `UPDATE authors
              SET
              firstName = ?,
              lastName = ?,
              dob = ?,
              sex = ?,
              biography = ?
              WHERE authorId = ?
              `;
   let sqlParams = [firstName, lastName, dob, sex, bio, authorId];
   const [rows] = await pool.query(sql, sqlParams);
   res.redirect('/authors')
});

app.post('/updateQuote', isUserAuthenticated, async (req, res) => {
   let quoteId = req.body.quoteId;
   let authorId = req.body.authorId;
   let quote = req.body.quote;

   let sql = `UPDATE quotes
              SET
              quote = ?,
              authorId = ?
              WHERE quoteId = ?
              `;
   let sqlParams = [quote, authorId, quoteId];
   const [rows] = await pool.query(sql, sqlParams);
   res.redirect('/quotes')
});

//route to display the form to add a new author
app.get('/addAuthor', isUserAuthenticated, (req, res) => {
   res.render('addAuthor.ejs')
});

//route to save the author info into the database
app.post('/addAuthor', isUserAuthenticated, async (req, res) => {

   let firstName = req.body.firstName;
   let lastName = req.body.lastName;
   let dob = req.body.dob;
   let bio = req.body.bio;

   let sql = `INSERT INTO authors
               (firstName, lastName, dob, biography)
               VALUES
               (?, ?, ?, ?)`;
   let sqlParams = [firstName, lastName, dob, bio];

   const [rows] = await pool.query(sql, sqlParams);

   res.redirect('/');

});

//route to display the form to add a new quote
app.get('/addQuote', isUserAuthenticated, async (req, res) => {

   let sql = `SELECT authorId, firstName, lastName
              FROM authors
              ORDER BY lastName`;
   const [authors] = await pool.query(sql);
   console.log(authors);

   let sql2 = `SELECT DISTINCT category
              FROM quotes`;
   const [categories] = await pool.query(sql2);
   console.log(categories);

   res.render('addQuotes.ejs', { authors, categories })
});

app.post('/addQuote', isUserAuthenticated, async (req, res) => {

   let category = req.body.category;
   let quote = req.body.quote;
   let author = req.body.authorId;
   let [firstName, lastName] = author.split(' ');

   let sql = `INSERT INTO quotes
               (quote, authorId, category)
               VALUES
               (?, (SELECT authorId FROM authors WHERE firstName = ? AND lastName = ? LIMIT 1), ?)`;
   let sqlParams = [quote, firstName, lastName, category];

   const [rows] = await pool.query(sql, sqlParams);

   res.redirect('/');

});


app.get("/dbTest", async (req, res) => {
   try {
      const [rows] = await pool.query("SELECT CURDATE()");
      res.send(rows);
   } catch (err) {
      console.error("Database error:", err);
      res.status(500).send("Database error!");
   }
});//dbTest
app.listen(3000, () => {
   console.log("Express server running")
})
