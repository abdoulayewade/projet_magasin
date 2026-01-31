const express = require('express');
const mysql = require('mysql2');
const app = express();

// Config
app.set('view engine', 'ejs');
app.use(express.urlencoded({ extended: true }));

// Connexion MySQL
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'magasins_db'
});

db.connect(err => {
    if (err) {
        console.error('Erreur MySQL:', err);
        return;
    }
    console.log('noConnecté à la base de données');
});

// Navigation partagée
const nav = [
    { lien: '/', label: 'Accueil' },
    { lien: '/ajouter', label: 'Ajouter' },
    { lien: '/recherche', label: 'Recherche' },
    { lien: '/stats', label: 'Statistiques' }
];

// PAGE ACCUEIL
app.get('/', (req, res) => {
    db.query('SELECT * FROM produits', (err, produits) => {
        if (err) return res.status(500).send('Erreur serveur');
        res.render('index', { produits, nav });
    });
});

// AJOUT PRODUIT
app.get('/ajouter', (req, res) => {
    res.render('ajouter', { erreur: null, data: {}, nav });
});

app.post('/produits', (req, res) => {
    const { nom, prix, quantite, categorie } = req.body;

    if (!nom || !prix || quantite === undefined || !categorie) {
        return res.status(400).render('ajouter', {
            erreur: 'Tous les champs sont obligatoires',
            data: req.body,
            nav
        });
    }

    if (prix <= 0 || quantite < 0) {
        return res.status(400).render('ajouter', {
            erreur: 'Prix > 0 et quantité ≥ 0',
            data: req.body,
            nav
        });
    }

    db.query(
        'INSERT INTO produits (nom, prix, quantite, categorie) VALUES (?, ?, ?, ?)',
        [nom, prix, quantite, categorie],
        (err, result) => {
            if (err) return res.status(500).send('Erreur serveur');
            res.send(`Produit ajouté avec succès (ID: ${result.insertId})`);
        }
    );
});

// MODIFIER PRODUIT
app.get('/modifier/:id', (req, res) => {
    db.query('SELECT * FROM produits WHERE id = ?', [req.params.id], (err, rows) => {
        if (rows.length === 0) return res.status(404).send('Produit non trouvé');
        res.render('modifier', { produit: rows[0], erreur: null, nav });
    });
});

app.post('/produits/:id/modifier', (req, res) => {
    const { nom, prix, quantite, categorie } = req.body;

    if (!nom || !prix || quantite < 0 || prix <= 0) {
        return res.render('modifier', {
            erreur: 'Champs invalides',
            produit: { ...req.body, id: req.params.id },
            nav
        });
    }

    db.query(
        'UPDATE produits SET nom=?, prix=?, quantite=?, categorie=? WHERE id=?',
        [nom, prix, quantite, categorie, req.params.id],
        err => {
            if (err) return res.status(500).send('Erreur serveur');
            res.redirect('/');
        }
    );
});

// SUPPRIMER
app.post('/produits/:id/supprimer', (req, res) => {
    db.query('SELECT quantite FROM produits WHERE id=?', [req.params.id], (err, rows) => {
        if (rows[0].quantite > 0) {
            return res.status(400).send('Suppression interdite : stock > 0');
        }

        db.query('DELETE FROM produits WHERE id=?', [req.params.id], () => {
            res.redirect('/');
        });
    });
});

// RECHERCHE
app.get('/recherche', (req, res) => {
    let sql = 'SELECT * FROM produits WHERE 1=1';
    let params = [];

    if (req.query.categorie) {
        sql += ' AND categorie = ?';
        params.push(req.query.categorie);
    }
    if (req.query.prix_min) {
        sql += ' AND prix >= ?';
        params.push(req.query.prix_min);
    }
    if (req.query.prix_max) {
        sql += ' AND prix <= ?';
        params.push(req.query.prix_max);
    }
    if (req.query.stock) {
        sql += ' AND quantite > 0';
    }

    db.query(sql, params, (err, produits) => {
        res.render('recherche', { produits, req: req.query, nav });
    });
});

// STATS
app.get('/stats', (req, res) => {
    const sql = `
        SELECT 
        COUNT(*) total,
        SUM(quantite) total_stock,
        SUM(prix * quantite) valeur,
        ROUND(AVG(prix)) moyenne,
        SUM(quantite = 0) rupture
        FROM produits
    `;

    db.query(sql, (err, stats) => {
        res.render('statistiques', { stats: stats[0], nav });
    });
});

// SERVER
app.listen(3000, () => {
    console.log(' Serveur lancé sur http://localhost:3000');
});
