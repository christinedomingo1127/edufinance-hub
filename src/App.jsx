import React, { useEffect, useMemo, useState } from 'react';
import { supabase, configured } from './supabase';
import {
  BookOpen, LayoutDashboard, MessageSquare, TrendingUp, Library,
  Info, Plus, Search, LogIn, LogOut, Heart, MessageCircle,
  Menu, X, UserRound, Send, LoaderCircle
} from 'lucide-react';

const categories = ['All', 'Students', 'Educators', 'Finance Professionals'];

const starterArticles = [
  ['Understanding the Cost of Higher Education','STUDENT FINANCE','Tuition is only one part of the cost of higher education. Consider books, transportation, meals, devices, and other living expenses when preparing a realistic study budget.'],
  ['The Importance of Financial Literacy in Schools','FINANCIAL LITERACY','Budgeting, saving, spending, and responsible borrowing are practical skills. Schools can help learners build confidence through classroom activities and real-life examples.'],
  ['Scholarships and Access to Education','EDUCATION FUNDING','Scholarships and grants can reduce financial barriers. Applicants should review eligibility, deadlines, required documents, and whether support includes living expenses.'],
  ['Technology and the Future of Education Finance','FINANCIAL TRENDS','Digital tools may improve payment processing, budgeting, and financial reporting. Accessibility, privacy, and security remain important considerations.']
];

// IMPORTANT: Keep PostCard outside App.
// This prevents comment inputs from losing focus while typing.
function PostCard({
  p, comments, commentDrafts, setCommentDrafts,
  like, addComment, guestMode, session, likedPosts
}) {
  const author = p.guest_name || p.profiles?.full_name || 'Community member';

  return (
    <article className="post">
      <div className="post-author">
        <div className="avatar">{author.slice(0, 1).toUpperCase()}</div>
        <div>
          <b className="post-author-name">{author}</b>
          <small>{p.category} · {new Date(p.created_at).toLocaleDateString()}</small>
        </div>
        <span className="pill">{p.category}</span>
      </div>

      <div className="discussion-topic">   <span className="topic-label">DISCUSSION TOPIC</span>   <h3>{p.title}</h3> </div>
      <p className="post-body">{p.body}</p>

                 <div className="post-actions">
        <button type="button" onClick={() => like(p.id)}>
          <Heart size={16} /> Like
        </button>

        <span>
          <MessageCircle size={16} /> {(comments[p.id] || []).length} comments
        </span>
      </div>

      <div className="comment-list">
        {(comments[p.id] || []).map(c => (
          <div className="comment" key={c.id}>
            <b>{c.guest_name || c.profiles?.full_name || 'Member'}:</b> {c.body}
          </div>
        ))}
      </div>

      <form className="comment-form" onSubmit={e => addComment(e, p.id)}>
        <input
          value={commentDrafts[p.id] || ''}
          onChange={e => setCommentDrafts(v => ({
            ...v,
            [p.id]: e.target.value
          }))}
          placeholder={guestMode || session ? 'Write a comment...' : 'Choose guest mode or sign in to comment'}
          maxLength="500"
        />
        <button type="submit" aria-label="Send comment">
          <Send size={16}/>
        </button>
      </form>
    </article>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [likedPosts, setLikedPosts] = useState([]);
  const [page, setPage] = useState('Dashboard');
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');

  const [authOpen, setAuthOpen] = useState(false);
  const [guestOpen, setGuestOpen] = useState(false);
  const [postOpen, setPostOpen] = useState(false);
  const [authMode, setAuthMode] = useState('signin');

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState('Students');

  const [commentDrafts, setCommentDrafts] = useState({});
  const [comments, setComments] = useState({});

  const [mobileNav, setMobileNav] = useState(false);
  const [article, setArticle] = useState(null);

  const [name, setName] = useState('');
  const [role, setRole] = useState('Students');

  const [guestMode, setGuestMode] = useState(false);
  const [guestName, setGuestName] = useState('');

  const notify = (msg) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 4000);
  };

  useEffect(() => {
    if (!configured) return;

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });

    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((event, s) => {
        setSession(s);

        if (event === 'PASSWORD_RECOVERY') {
          setAuthMode('update');
          setAuthOpen(true);
        }
      });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session || !configured) {
      setProfile(null);
      return;
    }

    let alive = true;

    supabase.from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (alive) {
          setProfile(data);
          if (data) {
            setName(data.full_name || '');
            setRole(data.role || 'Students');
          }
        }
      });

    return () => {
      alive = false;
    };
  }, [session]);

  const loadPosts = async () => {
    if (!configured) return;

    const { data, error } = await supabase
      .from('posts')
      .select('id,title,body,category,created_at,author_id,guest_name,profiles!posts_author_id_fkey(full_name,role)')
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      notify(error.message);
      return;
    }

    setPosts(data || []);
  };

  useEffect(() => {
    if (configured) loadPosts();
  }, []);

  useEffect(() => {
    if (!configured || posts.length === 0) {
      setComments({});
      return;
    }

    let alive = true;

    supabase.from('comments')
      .select('id,post_id,body,created_at,guest_name,profiles!comments_author_id_fkey(full_name)')
      .in('post_id', posts.map(p => p.id))
      .order('created_at')
      .then(({ data, error }) => {
        if (error) {
          notify(error.message);
          return;
        }

        if (alive) {
          const grouped = {};
          (data || []).forEach(c => {
            (grouped[c.post_id] ??= []).push(c);
          });
          setComments(grouped);
        }
      });

    return () => {
      alive = false;
    };
  }, [posts]);

  const filtered = useMemo(
    () => posts.filter(p =>
      (filter === 'All' || p.category === filter) &&
      (`${p.title} ${p.body} ${p.guest_name || p.profiles?.full_name || ''}`)
        .toLowerCase().includes(search.toLowerCase())
    ),
    [posts, filter, search]
  );

  const signOut = async () => {
    await supabase.auth.signOut();
    setGuestMode(false);
    setGuestName('');
    setPage('Dashboard');
    notify('Signed out.');
  };

  const enterGuestMode = (e) => {
    e.preventDefault();

    const cleanName = guestName.trim();

    if (cleanName.length < 2 || cleanName.length > 40) {
      notify('Please enter a name between 2 and 40 characters.');
      return;
    }

    setGuestName(cleanName);
    setGuestMode(true);
    setGuestOpen(false);
    notify(`Welcome, ${cleanName}. You are participating as a guest.`);
  };

  const authenticate = async (e) => {
    e.preventDefault();

    if (!configured) {
      notify('Connect Supabase first.');
      return;
    }

    setBusy(true);

    try {
      const email = e.target.email.value;
      const password = e.target.password?.value;

      if (authMode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin
        });

        if (error) throw error;

        setAuthOpen(false);
        setAuthMode('signin');
        notify('Password recovery email sent. Check your inbox.');
        return;
      }

      if (authMode === 'update') {
        const { error } = await supabase.auth.updateUser({ password });

        if (error) throw error;

        setAuthOpen(false);
        setAuthMode('signin');
        notify('Your password has been updated.');
        return;
      }

      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: name, role }
          }
        });

        if (error) throw error;

        if (data.session) {
          await supabase.from('profiles').upsert({
            id: data.user.id,
            full_name: name,
            role
          });
        } else {
          notify('Check your email to confirm your account, then sign in.');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password
        });

        if (error) throw error;
      }

      setGuestMode(false);
      setGuestName('');
      setAuthOpen(false);
    } catch (err) {
      notify(err.message);
    } finally {
      setBusy(false);
    }
  };

  const publish = async (e) => {
    e.preventDefault();

    if (!configured) {
      notify('Connect Supabase first.');
      return;
    }

    if (!session && !guestMode) {
      setGuestOpen(true);
      notify('Choose guest participation or sign in to publish.');
      return;
    }

    const cleanTitle = title.trim();
    const cleanBody = body.trim();

    if (cleanTitle.length < 3 || cleanBody.length < 3) {
      notify('Please enter a title and discussion of at least 3 characters.');
      return;
    }

    setBusy(true);

    const postData = {
      title: cleanTitle,
      body: cleanBody,
      category,
      author_id: session ? session.user.id : null,
      guest_name: session ? null : guestName
    };

    const { error } = await supabase.from('posts').insert(postData);

    setBusy(false);

    if (error) {
      notify(error.message);
      return;
    }

    setTitle('');
    setBody('');
    setPostOpen(false);
    await loadPosts();
    setPage('Discussions');
    notify('Your discussion has been published.');
  };

  const like = async (postId) => {
  if (!session) {
    setAuthMode('signin');
    setAuthOpen(true);
    notify('Please sign in to like a post.');
    return;
  }

  const alreadyLiked = likedPosts.includes(postId);

  if (alreadyLiked) {
    const { error } = await supabase
      .from('likes')
      .delete()
      .eq('post_id', postId)
      .eq('user_id', session.user.id);

    if (error) {
      notify(error.message);
      return;
    }

    setLikedPosts(v => v.filter(id => id !== postId));
    notify('Like removed.');
  } else {
    const { error } = await supabase.from('likes').upsert(
      { post_id: postId, user_id: session.user.id },
      { onConflict: 'post_id,user_id' }
    );

    if (error) {
      notify(error.message);
      return;
    }

    setLikedPosts(v => [...new Set([...v, postId])]);
    notify('Post liked.');
  }
};

  const addComment = async (e, postId) => {
    e.preventDefault();

    if (!session && !guestMode) {
      setGuestOpen(true);
      notify('Choose guest participation or sign in to comment.');
      return;
    }

    const value = commentDrafts[postId]?.trim();
    if (!value) return;

    const commentData = {
      post_id: postId,
      body: value,
      author_id: session ? session.user.id : null,
      guest_name: session ? null : guestName
    };

    const { error } = await supabase.from('comments').insert(commentData);

    if (error) {
      notify(error.message);
      return;
    }

    setCommentDrafts(v => ({ ...v, [postId]: '' }));

    const { data, error: fetchError } = await supabase
      .from('comments')
      .select('id,post_id,body,created_at,guest_name,profiles!comments_author_id_fkey(full_name)')
      .eq('post_id', postId)
      .order('created_at');

    if (fetchError) {
      notify(fetchError.message);
      return;
    }

    setComments(v => ({ ...v, [postId]: data || [] }));
    notify('Comment added.');
  };

  const nav = [
  ['Dashboard', LayoutDashboard],
  ['Discussions', MessageSquare],
  ['Articles', BookOpen],
  ['Case Studies', Library],
  ['Future Trends', TrendingUp],
  ['Resources', Library],
  ['About Us', Info]
];

  const Dashboard = () => (
    <>
      
<section className="hero">
  <div className="hero-content">
    <span className="eyebrow">
      EDUFINANCE HUB | KNOWLEDGE • COMMUNITY • FINANCE
    </span>

    <h1>
      Building a Better Understanding of Educational Finance.
    </h1>

    <p>
      Explore financial knowledge, exchange meaningful ideas, and
      connect with students, educators, and finance professionals
      working toward better educational opportunities.
    </p>

    <div className="hero-actions">
      <button
        className="btn light"
        onClick={() => setPage('Discussions')}
      >
        Explore Discussions →
      </button>

      <button
        className="btn outline"
        onClick={() => setPostOpen(true)}
      >
        + Start a Discussion
      </button>
    </div>
  </div>
</section>


      <div className="stats">
        <div><strong>{posts.length}</strong><span>Community posts</span></div>
        <div><strong>3</strong><span>Community groups</span></div>
        <div><strong>24/7</strong><span>Knowledge sharing</span></div>
      </div>

      <div className="section-heading">
        <h2>Latest Discussions</h2>
        <button className="text-btn" onClick={() => setPage('Discussions')}>View all →</button>
      </div>

      {posts.slice(0, 3).map(p => (
        <PostCard
          key={p.id}
          p={p}
          comments={comments}
          commentDrafts={commentDrafts}
          setCommentDrafts={setCommentDrafts}
          like={like}
          likedPosts={likedPosts}
          addComment={addComment}
          guestMode={guestMode}
          session={session}
        />
      ))}

      {posts.length === 0 && <Empty text="No discussions yet. Be the first to start a conversation."/>}

      <div className="community-grid">
        {[
          ['🎓','Students','Share experiences and financial challenges.'],
          ['📚','Educators','Share research and educational insights.'],
          ['📊','Finance Professionals','Discuss funding and financial strategies.']
        ].map(x => (
          <div className="community-card" key={x[1]}>
            <span>{x[0]}</span><b>{x[1]}</b><p>{x[2]}</p>
          </div>
        ))}
      </div>
    </>
  );

  const Empty = ({ text }) => <div className="empty">{text}</div>;

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="mobile-menu" onClick={() => setMobileNav(!mobileNav)}><Menu/></button>
        <div className="brand-mark">E</div>
        <div className="brand">
          <b>EduFinance <span>Hub</span></b>
          <small>Knowledge · Community · Opportunity</small>
        </div>
        <div className="top-spacer"/>
        <span className="demo-label">EDUCATIONAL FINANCE COMMUNITY</span>

        {session ? (
          <button className="account-btn" onClick={signOut}><LogOut size={16}/> Sign out</button>
        ) : guestMode ? (
          <button className="account-btn" onClick={() => {
            setGuestMode(false);
            setGuestName('');
            notify('Guest mode ended.');
          }}>
            <LogOut size={16}/> Exit guest
          </button>
        ) : (
          <>
            <button className="account-btn" onClick={() => setGuestOpen(true)}>Discuss as Guest</button>
            <button className="account-btn" onClick={() => {
              setAuthMode('signin');
              setAuthOpen(true);
            }}>
              <LogIn size={16}/> Sign in / Join
            </button>
          </>
        )}
      </header>

      {guestMode && (
        <div className="setup-warning">
          Participating as guest: <b>{guestName}</b>. Your posts and comments will use this display name.
        </div>
      )}

      <div className="layout">
        <aside className={`sidebar ${mobileNav ? 'open' : ''}`}>
          <div className="side-label">MAIN MENU</div>
          {nav.map(([n, Icon]) => (
            <button key={n} className={`nav-item ${page === n ? 'selected' : ''}`} onClick={() => {
              setPage(n);
              setMobileNav(false);
            }}>
              <Icon size={18}/>{n}
            </button>
          ))}

          <div className="side-label account-label">YOUR ACCOUNT</div>
          <button className={`nav-item ${page === 'My Profile' ? 'selected' : ''}`} onClick={() => {
            setPage('My Profile');
            setMobileNav(false);
          }}>
            <UserRound size={18}/>My Profile
          </button>

          <button className="nav-item" onClick={() => setPostOpen(true)}>
            <Plus size={18}/>Create a Post
          </button>

          <div className="sidebar-note">
            <b>Share knowledge.</b>
            <p>Your ideas can help shape the future of education finance.</p>
          </div>
        </aside>

        <main className="content">
          
{page === 'Dashboard' && Dashboard()}

          {page === 'Discussions' && (
            <>
              <div className="page-heading">
                <div><h1>Community Discussions</h1><p>Share questions, ideas, and experiences.</p></div>
                <button className="btn primary" onClick={() => setPostOpen(true)}><Plus size={16}/> New post</button>
              </div>

              <div className="search-box">
                <Search size={17}/>
                <input placeholder="Search discussions and topics..." value={search} onChange={e => setSearch(e.target.value)}/>
              </div>

              <div className="filters">
                {categories.map(c => (
                  <button className={filter === c ? 'active' : ''} key={c} onClick={() => setFilter(c)}>{c}</button>
                ))}
              </div>

              {filtered.map(p => (
                <PostCard
                  key={p.id}
                  p={p}
                  comments={comments}
                  commentDrafts={commentDrafts}
                  setCommentDrafts={setCommentDrafts}
                  like={like}
                  likedPosts={likedPosts}
                  addComment={addComment}
                  guestMode={guestMode}
                  session={session}
                />
              ))}

              {filtered.length === 0 && <Empty text="No discussions found. Try another search or create a post."/>}
            </>
          )}

          {page === 'Articles' && (
  <>
    <div className="page-heading">
      <div>
        <h1>Educational Finance Articles</h1>
        <p>
          Research, policy updates, and insights on educational financing
          and the future of higher education.
        </p>
      </div>
    </div>

    <div className="article-grid">
      {[
        {
          title: "Government Funding for Free Higher Education in the Philippines",
          tag: "Philippine Higher Education",
          date: "August 16, 2026",
          author: "Department of Budget and Management",
          desc: "The Department of Budget and Management released ₱9.753 billion to CHED to address funding deficiencies under the Free Higher Education Program involving 108 state universities and colleges. The funding covers obligations from three academic years and helps ease financial pressure on public universities.",
          image: "https://images.unsplash.com/photo-1741699427799-3fbb70fce948?auto=format&fit=crop&fm=jpg&q=80&w=1200",
          imageAlt: "University campus and students",
          source: "https://www.dbm.gov.ph/index.php/management-2/4169-dbm-releases-p9-75-b-to-address-free-higher-education-funding-needs-of-108-sucs"
        },
        {
         title: "How Universities Are Financed Around the World",
          tag: "Institutional Financing",
          date: "September 29, 2026",
          author: "OECD",
          desc: "The OECD's Education at a Glance 2026 report compares how higher education institutions are funded across countries. Public funding accounts for an average of 68% of tertiary education expenditure across OECD countries. The report highlights differences in public investment, tuition policies, private contributions, and research spending.",
          image: "https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?auto=format&fit=crop&w=900&q=80",
          imageAlt: "University library",
          source: "https://www.oecd.org/en/publications/education-at-a-glance-2026_b4968bbc-en/full-report/how-is-tertiary-education-financed_0ea46018.html"
        },
        {
          title: "Global Higher Education Trends: Access, Financing, and Technology",
          tag: "Future Trends",
          date: "May 12, 2026",
          author: "UNESCO",
          desc: "UNESCO's first Higher Education Global Trends Report examines developments across 146 countries. Global higher education enrollment reached 269 million students in 2024, although access remains unequal. The report explores financing, digital transformation, artificial intelligence, student mobility, and educational inclusion.",
          image: "https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=900&q=80",
          imageAlt: "University students studying together",
          source: "https://www.unesco.org/en/articles/number-students-higher-education-more-doubled-20-years-inequalities-remain"
        },
        {
          title: "Digital Financial Management and Sustainability in Philippine Universities",
          tag: "Financial Management",
          date: "2025",
          author: "Arlen Palomas",
          desc: "This Philippine research study examines how financial technology adoption and strategic financial planning relate to fiscal sustainability in higher education institutions. It involved 40 Philippine institutions and highlights the potential role of digital tools in improving financial management and institutional resilience.",
          image: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=900&q=80",
          imageAlt: "Digital financial dashboard",
          source: "https://scimatic.org/show_manuscript/5713"
        },
        {
          title: "Funding Challenges in University Digital Transformation",
          tag: "Digital Transformation",
          date: "September 22, 2026",
          author: "Jisc",
          desc: "A 2026 assessment of 83 UK higher education providers identified funding and investment as major barriers to digital transformation. Staff capacity and time were also important challenges. Universities need sustainable budgets, skilled personnel, and coordinated planning to modernize their services.",
          image: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80",
          imageAlt: "Digital technology and laptop",
          source: "https://www.jisc.ac.uk/news/all/funding-and-staff-capacity-biggest-barriers-to-digital-transformation-for-uk-universities-finds-new-jisc-report"
        },
        {
          title: "Student Financial Assistance and Higher Education Participation",
          tag: "Student Financial Aid",
          date: "July 22, 2025",
          author: "Krzysztof Czarnecki and Tomas Korpi",
          desc: "This study examines student funding policies across 32 countries with high levels of higher education participation. It explores grants, student loans, and tuition fees. Its findings suggest that non-repayable student funding can become particularly important for further enrollment growth in countries where higher education participation is already widespread.",
          image: "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=900&q=80",
          imageAlt: "Financial documents and planning",
          source: "https://link.springer.com/article/10.1007/s10734-025-01504-1"
        }
      ].map((article) => (
        <article className="article-card" key={article.title}>
          <div className="article-art">
            <img
              src={article.image}
              alt={article.imageAlt}
              style={{
                width: "100%",
                height: "180px",
                objectFit: "cover",
                display: "block"
              }}
            />
          </div>

          <div className="article-content">
            <span className="pill">{article.tag}</span>
            <h3>{article.title}</h3>
            <small>{article.author} · {article.date}</small>
            <p>{article.desc}</p>

            <button
              className="text-btn"
              onClick={() => setArticle([article.title, article.desc])}
            >
              Read summary →
            </button>

            <a
              className="text-btn"
              href={article.source}
              target="_blank"
              rel="noopener noreferrer"
            >
              Original source ↗
            </a>
          </div>
        </article>
      ))}
    </div>
  </>
)}

          {page === 'Case Studies' && (
            <>
              <div className="page-heading discussion-heading">
                <div>
                  <h1>Case Study: University of the Philippines</h1>
                  <p>An analysis of public funding, student access, and financial management in Philippine higher education.</p>
                </div>
              </div>

              <div className="article-grid">
                <article className="article-card">
                  <div className="article-content">
                    <span className="pill">Institutional Background</span>
                    <h3>University of the Philippines System</h3>
                    <p>
                      The University of the Philippines (UP) is the country's
                      national university and a public higher education
                      institution. Its financing is closely connected to
                      government support, public education policies, and its
                      responsibility to provide quality and accessible
                      higher education.
                    </p>
                  </div>
                </article>

                <article className="article-card">
                  <div className="article-content">
                    <span className="pill">Funding Sources</span>
                    <h3>How UP is Funded</h3>
                    <p>
                      UP receives funding through national government
                      appropriations included in the General Appropriations
                      Act. Public funding supports personnel services,
                      maintenance and operating expenses, and capital
                      projects. The university also publishes financial
                      statements and budget documents that help explain its
                      financial resources and expenditures.
                    </p>
                  </div>
                </article>

                <article className="article-card">
                  <div className="article-content">
                    <span className="pill">Budget Analysis</span>
                    <h3>FY 2024 Government Budget</h3>
                    <p>
                       According to the DBM FY 2024 final budget report, the UP System
                       received ₱30.44 billion in total allotments. It recorded ₱26.59
                       billion in obligations and ₱19.48 billion in disbursements.
                       These figures show the difference between funds made available,
                       funds committed to expenses, and actual payments.
                    
                    </p>
                  </div>
                </article>

                <article className="article-card">
                  <div className="article-content">
                    <span className="pill">Student Access</span>
                    <h3>Free Higher Education</h3>
                    <p>
                      Republic Act No. 10931 provides free tuition and other
                      school fee benefits for eligible students in state
                      universities and colleges. This policy helps reduce
                      financial barriers and makes higher education more
                      accessible, while requiring public funding to support
                      its implementation.
                    </p>
                  </div>
                </article>

                <article className="article-card">
                  <div className="article-content">
                    <span className="pill">Critical Analysis</span>
                    <h3>Financial Challenges</h3>
                    <p>
                      Dependence on government appropriations makes long-term
                      planning sensitive to national budget priorities.
                      Universities must also balance personnel costs,
                      facilities, research, technology, and student services.
                      Budget approval alone does not guarantee that funds
                      are released and spent on time.
                    </p>
                  </div>
                </article>

                <article className="article-card">
                  <div className="article-content">
                    <span className="pill">Recommendations</span>
                    <h3>Improving Financial Sustainability</h3>
                    <p>
                      UP can strengthen financial sustainability through
                      transparent budget reporting, careful expenditure
                      monitoring, stronger research partnerships, and
                      responsible use of available resources. Protecting
                      student assistance and essential academic services
                      should remain a priority.
                    </p>
                  </div>
                </article>
              </div>

              <section className="article-card" style={{marginTop: '24px', padding: '24px'}}>
                <span className="pill">Educational Finance Concepts</span>
                <h3>Connection to Educational Finance</h3>
                <p>
                  <strong>Equity:</strong> Public funding and free tuition
                  policies help students from different economic backgrounds
                  access higher education.
                </p>
                <p>
                  <strong>Efficiency:</strong> Budget monitoring helps ensure
                  that available funds are used for their intended purposes.
                </p>
                <p>
                  <strong>Public accountability:</strong> Published budgets
                  and audited financial reports allow the public to examine
                  how university resources are managed.
                </p>
                <p>
                  <strong>Financial sustainability:</strong> Universities
                  need reliable funding and responsible long-term planning
                  to maintain quality education.
                </p>
              </section>

<section className="article-card" style={{marginTop: '24px', padding: '24px'}}>
  <span className="pill">Financial Analysis</span>
  <h3>UP System FY 2024 Budget Implementation</h3>
  <p>
    The Department of Budget and Management's final FY 2024 report
    provides the following figures. Amounts are rounded to two
    decimal places.
  </p>

  <div style={{overflowX: 'auto'}}>
    <table>
      <thead>
        <tr>
          <th>Budget Measure</th>
          <th>Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr><td>Total allotments</td><td>₱30.44 billion</td></tr>
        <tr><td>Total obligations</td><td>₱26.59 billion</td></tr>
        <tr><td>Unobligated allotments</td><td>₱3.86 billion</td></tr>
        <tr><td>Disbursements</td><td>₱19.48 billion</td></tr>
      </tbody>
    </table>
  </div>

  <h3>What the Figures Tell Us</h3>
  <p>
    The 87.3% obligation rate indicates that most of the allotments
    were committed to expenses. However, the 73.3% disbursement rate
    over obligations shows that not all committed funds had been
    paid by the end of the reporting period.
  </p>
  <p>
    This difference highlights the importance of timely procurement,
    project implementation, payment processing, and financial
    monitoring. A university must not only receive funding but also
    convert available resources into actual educational services.
  </p>
  <p>
    <strong>Critical insight:</strong> A high obligation rate alone
    does not prove that a university has achieved good educational
    outcomes. Financial performance should also be assessed through
    improvements in facilities, research, student support, and
    quality of education.
  </p>
  <p>
    <a
      href="https://www.dbm.gov.ph/wp-content/uploads/e-Fund_Releases/SAOB2024/4thQuarter/Final/08.%20SUCs.pdf"
      target="_blank"
      rel="noreferrer"
    >
      View the official DBM FY 2024 final report
    </a>
  </p>
</section>

<section className="article-card" style={{marginTop: '24px', padding: '24px'}}>
  <span className="pill">Official Budget Data</span>
  <h3>UP System Budget Allocation for FY 2026</h3>

  <p>
    The FY 2026 General Appropriations Act provides the UP System
    with ₱29.47 billion in new appropriations. The allocation
    supports university instruction, research, extension services,
    hospital operations, and other institutional activities.
  </p>

  <div style={{overflowX: 'auto'}}>
    <table>
      <thead>
        <tr>
          <th>Program</th>
          <th>FY 2026 Allocation</th>
        </tr>
      </thead>
      <tbody>
        <tr><td>Higher Education</td><td>₱11.70 billion</td></tr>
        <tr><td>Hospital Services</td><td>₱8.10 billion</td></tr>
        <tr><td>Advanced Education</td><td>₱2.13 billion</td></tr>
        <tr><td>Research</td><td>₱1.76 billion</td></tr>
        <tr><td>Technical Advisory and Extension</td><td>₱427.73 million</td></tr>
        <tr><td>General Administration and Support</td><td>₱2.95 billion</td></tr>
        <tr><td>Support to Operations</td><td>₱583.64 million</td></tr>
        <tr><td>Locally Funded Projects</td><td>₱1.83 billion</td></tr>
        <tr><th>Total</th><th>₱29.47 billion</th></tr>
      </tbody>
    </table>
  </div>

  <p>
    The Higher Education Program includes ₱2.37 billion for
    Free Higher Education. This allocation is already included
    in the Higher Education total and should not be counted twice.
  </p>

  <h3>Budget Comparison: FY 2025 and FY 2026</h3>
  <p>
    The UP System's new appropriations increased from approximately
    ₱22.70 billion in FY 2025 to ₱29.47 billion in FY 2026.
    This represents an increase of approximately 29.9%.
  </p>

  <h3>Financial Interpretation</h3>
  <p>
    The budget distribution shows that UP supports several
    responsibilities beyond undergraduate instruction. It also
    finances advanced education, research, public hospital services,
    and community extension activities.
  </p>
  <p>
    The substantial hospital allocation reflects the UP System's
    role in public health services, particularly through the
    Philippine General Hospital. Research funding also supports
    the university's contribution to knowledge development and
    innovation.
  </p>
  <p>
    The increase in approved appropriations indicates a larger
    authorized budget for FY 2026. However, it does not automatically
    mean that all funds were released, obligated, or spent. Actual
    financial performance must still be evaluated using DBM
    expenditure reports and Commission on Audit findings.
  </p>

  <p>
    <strong>Official sources:</strong>
  </p>
  <ul>
    <li>
      <a href="https://www.dbm.gov.ph/wp-content/uploads/GAA/GAA2026/VolumeIA/SUCS/A.pdf"
        target="_blank" rel="noreferrer">
        DBM – FY 2026 General Appropriations Act, UP System
      </a>
    </li>
    <li>
      <a href="https://www.dbm.gov.ph/wp-content/uploads/GAA/GAA2025/VolumeIB/SNA.pdf"
        target="_blank" rel="noreferrer">
        DBM – FY 2025 General Appropriations Act
      </a>
    </li>
  </ul>
</section>

              <section className="article-card" style={{marginTop: '24px', padding: '24px'}}>
                <span className="pill">References</span>
                <h3>Sources and Documentation</h3>
                <ul>
                  <li>
                    <a href="https://www.dbm.gov.ph/wp-content/uploads/NEP2024/SUCS/SUCS.pdf" target="_blank" rel="noreferrer">
                      Department of Budget and Management. FY 2024 Expenditure Program.
                    </a>
                  </li>
                  <li>
                    <a href="https://up.edu.ph/budget-and-finances/" target="_blank" rel="noreferrer">
                      University of the Philippines. Budget and Finances.
                    </a>
                  </li>
                  <li>
                    <a href="https://www.dbm.gov.ph/wp-content/uploads/e-Fund_Releases/SAOB2024/4thQuarter/Updated-as-of-April-29-2025/08_SUCs.pdf" target="_blank" rel="noreferrer">
                      Department of Budget and Management. FY 2024 Statement of Appropriations, Allotments, Obligations, Disbursements and Balances.
                    </a>
                  </li>
                  <li>
                    <a href="https://www.officialgazette.gov.ph/2017/08/03/republic-act-no-10931/" target="_blank" rel="noreferrer">
                      Republic Act No. 10931. Universal Access to Quality Tertiary Education Act.
                    </a>
                  </li>
                </ul>
              </section>
            </>
          )}

          {page === 'Future Trends' && (
  <>
    <div className="page-heading">
      <div>
        <h1>Future Trends in Educational Finance</h1>
        <p>
          Exploring emerging developments, financial challenges,
          and opportunities shaping higher education.
        </p>
      </div>
    </div>

    <div style={{
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
      gap: "22px",
      marginTop: "24px"
    }}>
      {[
        {
          title: "Artificial Intelligence and Digital Transformation",
          tag: "Technology and Innovation",
          desc: "Artificial intelligence and digital systems may transform university budgeting, financial planning, student services, and administrative operations. Institutions will need to consider technology costs, staff training, cybersecurity, and responsible AI use.",
          question: "How should universities invest in AI while maintaining financial accountability?",
          image: "https://images.unsplash.com/photo-1753613648137-602c669cbe07?auto=format&fit=crop&fm=jpg&q=80&w=1200",
          alt: "Laptop displaying data analysis"
        },
        {
          title: "Digital Payments and Financial Services",
          tag: "Digital Finance",
          desc: "Digital payment platforms, online tuition portals, and electronic financial services are changing how students and universities manage transactions. Convenience must be balanced with data privacy, security, and access for students with limited connectivity.",
          question: "Can digital payment systems make university transactions more accessible and efficient?",
          image: "https://images.unsplash.com/photo-1758270704464-f980b03b9633?auto=format&fit=crop&fm=jpg&q=80&w=1200",
          alt: "University students using smartphones"
        },
        {
          title: "Sustainable University Financing",
          tag: "Financial Sustainability",
          desc: "Universities are exploring ways to maintain stable funding while investing in energy-efficient buildings, renewable energy, and sustainable campus facilities. Long-term planning can help institutions manage operating expenses and environmental risks.",
          question: "How can universities balance sustainability investments with limited budgets?",
          image: "https://images.unsplash.com/photo-1788591462308-8b546246a2de?auto=format&fit=crop&fm=jpg&q=80&w=1200",
          alt: "University buildings with solar panels"
        },
        {
          title: "Equal Access to Educational Opportunities",
          tag: "Student Financial Assistance",
          desc: "Scholarships, grants, tuition assistance, and student support programs remain important tools for improving access to higher education. Institutions need transparent financial assistance policies that reach students who need support.",
          question: "How can financial assistance programs reach more disadvantaged students?",
          image: "https://images.unsplash.com/photo-1758270704524-596810e891b5?auto=format&fit=crop&fm=jpg&q=80&w=1200",
          alt: "University students attending a lecture"
        },
        {
          title: "University-Industry Partnerships",
          tag: "Research and Development",
          desc: "Collaboration between universities, businesses, and research organizations can create opportunities for research funding, specialized training, scholarships, and innovation. Partnerships also require clear agreements and accountability.",
          question: "How can partnerships help universities develop new funding opportunities?",
          image: "https://images.unsplash.com/photo-1569653402334-2e98fbaa80ee?auto=format&fit=crop&fm=jpg&q=80&w=1200",
          alt: "University computer and engineering laboratory"
        }
      ].map((trend) => (
        <article
          key={trend.title}
          style={{
            background: "#ffffff",
            border: "1px solid #e5e7eb",
            borderRadius: "14px",
            overflow: "hidden",
            boxShadow: "0 3px 12px rgba(16,24,40,0.05)"
          }}
        >
          <img
            src={trend.image}
            alt={trend.alt}
            style={{
              display: "block",
              width: "100%",
              height: "190px",
              objectFit: "cover"
            }}
          />

          <div style={{ padding: "22px" }}>
            <span style={{
              fontSize: "12px",
              color: "#687487",
              fontWeight: "600",
              letterSpacing: "0.04em"
            }}>
              {trend.tag}
            </span>

            <h3 style={{
              fontSize: "20px",
              lineHeight: "1.4",
              color: "#263548",
              margin: "12px 0"
            }}>
              {trend.title}
            </h3>

            <p style={{
              fontSize: "15px",
              lineHeight: "1.8",
              color: "#596579"
            }}>
              {trend.desc}
            </p>

            <div style={{
              borderTop: "1px solid #e5e7eb",
              marginTop: "18px",
              paddingTop: "15px"
            }}>
              <p style={{
                fontSize: "14px",
                lineHeight: "1.7",
                color: "#40536b",
                margin: 0
              }}>
                <strong>Question to explore:</strong> {trend.question}
              </p>
            </div>
          </div>
        </article>
      ))}
    </div>

    <div style={{
      background: "#f5f6f8",
      border: "1px solid #e5e7eb",
      borderRadius: "14px",
      padding: "24px",
      marginTop: "28px"
    }}>
      <h2 style={{
        fontSize: "21px",
        color: "#263548",
        marginTop: 0
      }}>
        Join the Conversation
      </h2>

      <p style={{
        fontSize: "15px",
        lineHeight: "1.8",
        color: "#596579"
      }}>
        How should Philippine universities prepare their budgets
        for emerging technologies while keeping higher education
        affordable and accessible?
      </p>

      <button
        className="btn primary"
        onClick={() => setPage('Discussions')}
      >
        Discuss These Trends
      </button>
    </div>
  </>
)}
          
          {page === 'Resources' && (
            <>
              <div className="page-heading">
                <div>
                  <h1>Educational Finance Resources</h1>
                  <p>
                    Explore Philippine education policies, legal foundations,
                    government funding programs, and financial literacy resources.
                  </p>
                </div>
              </div>

              <div className="resource-card">
                <h2>Scholarships and Student Financial Assistance</h2>
                <p>
                  Learn about government programs that help students finance
                  their education.
                </p>
                <ul>
                  <li>
                    <a href="https://unifast.gov.ph/" target="_blank" rel="noreferrer">
                      Unified Student Financial Assistance System for Tertiary Education (UniFAST)
                    </a>
                  </li>
                  <li>
                    <a href="https://ched.gov.ph/" target="_blank" rel="noreferrer">
                      Commission on Higher Education (CHED)
                    </a>
                  </li>
                  <li>
                    <a href="https://www.tesda.gov.ph/" target="_blank" rel="noreferrer">
                      Technical Education and Skills Development Authority (TESDA)
                    </a>
                  </li>
                </ul>

                <h2>Government Funding and Budget Reports</h2>
                <p>
                  Understand how public funds are allocated, monitored,
                  and used to support educational institutions.
                </p>
                <ul>
                  <li>
                    <a href="https://www.dbm.gov.ph/" target="_blank" rel="noreferrer">
                      Department of Budget and Management (DBM)
                    </a>
                  </li>
                  <li>
                    <a href="https://up.edu.ph/philippine-transparency-seal/" target="_blank" rel="noreferrer">
                      University of the Philippines Transparency Seal
                    </a>
                  </li>
                  <li>
                    <a href="https://www.coa.gov.ph/" target="_blank" rel="noreferrer">
                      Commission on Audit (COA)
                    </a>
                  </li>
                </ul>

                <h2>Financial Literacy and Budgeting</h2>
                <p>
                  Develop practical financial management skills for students,
                  educators, and educational institutions.
                </p>
                <ul>
                  <li>Personal budgeting and expense tracking</li>
                  <li>Saving and planning for educational expenses</li>
                  <li>Understanding scholarships, grants, and student assistance</li>
                  <li>Responsible borrowing and financial decision-making</li>
                  <li>Financial planning and resource allocation in schools</li>
                </ul>

                <h2>Legal Bases of Educational Finance in the Philippines</h2>
                <p>
                  The following laws and constitutional provisions establish
                  the legal foundations for educational access, public funding,
                  student assistance, institutional governance, and financial
                  accountability.
                </p>

                <h3>1. 1987 Philippine Constitution – Article XIV</h3>
                <p>
                  Establishes the State's responsibility to protect and promote
                  the right of every Filipino to quality education. It also
                  provides the constitutional foundation for public support
                  of education, scholarships, and educational institutions.
                </p>
                <a href="https://officialgazette.gov.ph/constitutions/1987-constitution/"
                  target="_blank" rel="noreferrer">
                  Read the 1987 Philippine Constitution
                </a>

                <h3>2. Republic Act No. 7722 – Higher Education Act of 1994</h3>
                <p>
                  Created the Commission on Higher Education (CHED), which
                  develops policies, plans, and programs for higher education
                  and exercises oversight responsibilities under the law.
                </p>
                <a href="https://lawphil.net/statutes/repacts/ra1994/ra_7722_1994.html"
                  target="_blank" rel="noreferrer">
                  Read Republic Act No. 7722
                </a>

                <h3>3. Republic Act No. 8292 – Higher Education Modernization Act of 1997</h3>
                <p>
                  Establishes governance and financial management provisions
                  for chartered state universities and colleges, including
                  powers of governing boards concerning institutional funds,
                  income, and development. Important: Section 13 expressly
                  excludes the UP System's charter from the Act, except for
                  the provision on Board chairmanship.
                </p>
                <a href="https://lawphil.net/statutes/repacts/ra1997/ra_8292_1997.html"
                  target="_blank" rel="noreferrer">
                  Read Republic Act No. 8292
                </a>

                <h3>4. Republic Act No. 10687 – UniFAST Act of 2015</h3>
                <p>
                  Establishes a comprehensive and unified system of student
                  financial assistance, including scholarships, grants-in-aid,
                  and student loans. It also provides for financial management,
                  accounting, and accountability of student assistance funds.
                </p>
                <a href="https://lawphil.net/statutes/repacts/ra2015/ra_10687_2015.html"
                  target="_blank" rel="noreferrer">
                  Read Republic Act No. 10687
                </a>

                <h3>5. Republic Act No. 10931 – Universal Access to Quality Tertiary Education Act</h3>
                <p>
                  Provides free tuition and other school fees for eligible
                  students in state universities and colleges (SUCs), local
                  universities and colleges (LUCs), and state-run technical-vocational
                  institutions. It also establishes the Tertiary Education
                  Subsidy and student loan program.
                </p>
                <a href="https://lawphil.net/statutes/repacts/ra2017/ra_10931_2017.html"
                  target="_blank" rel="noreferrer">
                  Read Republic Act No. 10931
                </a>

                <h3>6. Republic Act No. 11396 – SUC Land Use Development and Infrastructure Plan Act</h3>
                <p>
                  Requires state universities and colleges to prepare and
                  implement long-term land-use and infrastructure plans.
                  These plans include financial planning, funding sources,
                  income, loans, and other financing arrangements for
                  institutional development.
                </p>
                <a href="https://lawphil.net/statutes/repacts/ra2019/ra_11396_2019.html"
                  target="_blank" rel="noreferrer">
                  Read Republic Act No. 11396
                </a>

                <h3>7. Republic Act No. 12325 – 2026 Amendment to the Universal Access to Quality Tertiary Education Act</h3>
                <p>
                  Amends RA 10931 to enhance tertiary education assistance,
                  including changes to the Tertiary Education Subsidy,
                  prioritization of economically disadvantaged learners,
                  and reporting requirements for program implementation
                  and budget utilization.
                </p>
                <a href="https://lawphil.net/statutes/repacts/ra2026/ra_12325_2026.html"
                  target="_blank" rel="noreferrer">
                  Read Republic Act No. 12325
                </a>

                <h2>Research and Official Publications</h2>
                <p>
                  Use these sources when preparing educational finance
                  research, case studies, and policy analysis.
                </p>
                <ul>
                  <li>
                    <a href="https://lawphil.net/" target="_blank" rel="noreferrer">
                      Lawphil – Philippine Laws and Jurisprudence
                    </a>
                  </li>
                  <li>
                    <a href="https://officialgazette.gov.ph/" target="_blank" rel="noreferrer">
                      Official Gazette of the Republic of the Philippines
                    </a>
                  </li>
                  <li>
                    <a href="https://www.dbm.gov.ph/" target="_blank" rel="noreferrer">
                      Government Budget Documents
                    </a>
                  </li>
                  <li>
                    <a href="https://www.coa.gov.ph/" target="_blank" rel="noreferrer">
                      Government Audit Reports
                    </a>
                  </li>
                </ul>

                <p>
                  <strong>Academic reminder:</strong> Always consult the
                  complete law, its amendments, and applicable implementing
                  rules and regulations when preparing research or making
                  legal interpretations.
                </p>
              </div>
            </>
          )}

          {page === 'About Us' && (
            <>
              <section className="hero">
                <span className="eyebrow">ABOUT OUR PLATFORM</span>
                <h1>Knowledge connects us.</h1>
                <p>
                  EduFinance Hub brings students, educators, and finance
                  professionals together to exchange ideas and explore
                  solutions for a more accessible and sustainable
                  education system.
                </p>
              </section>

              <div className="resource-card">
                <h2>Who We Are</h2>
                <p>
                  EduFinance Hub is an online educational finance community
                  created to support ongoing discussions about educational
                  funding, financial literacy, institutional budgeting,
                  scholarships, and future trends in education finance.
                  Members can share articles, insights, experiences,
                  and opinions through a common learning platform.
                </p>

                <h2>Our Mission</h2>
                <p>
                  To provide an accessible online space where students,
                  educators, and finance professionals can share knowledge,
                  discuss educational financial challenges, and promote
                  informed decisions about education funding and resource
                  management.
                </p>

                <h2>Our Vision</h2>
                <p>
                  A knowledgeable and collaborative community that
                  contributes to equitable access to quality education
                  and responsible, transparent, and sustainable
                  educational financing.
                </p>

                <h2>Our Objectives</h2>
                <ul>
                  <li>Encourage meaningful discussions about educational finance.</li>
                  <li>Promote financial literacy and responsible money management.</li>
                  <li>Share reliable articles, research, and educational resources.</li>
                  <li>Explore scholarships, grants, and government funding programs.</li>
                  <li>Analyze institutional financing strategies and challenges.</li>
                  <li>Discuss innovations and future trends in educational finance.</li>
                </ul>

                <h2>Our Community</h2>

                <h3>Students</h3>
                <p>
                  Share personal experiences, discuss educational expenses,
                  and learn about scholarships and financial assistance.
                </p>

                <h3>Educators</h3>
                <p>
                  Exchange academic knowledge, discuss institutional funding,
                  and share strategies for improving educational access
                  and quality.
                </p>

                <h3>Finance Professionals</h3>
                <p>
                  Contribute expertise in budgeting, financial planning,
                  resource allocation, and sustainable funding strategies.
                </p>

                <h2>What Our Platform Offers</h2>
                <ul>
                  <li>Community discussions and interactive comments</li>
                  <li>Educational finance articles</li>
                  <li>Institutional case studies and financial analysis</li>
                  <li>Philippine educational finance laws and policies</li>
                  <li>Scholarship and financial literacy resources</li>
                  <li>Future trends in educational finance</li>
                </ul>

                <h2>Our Commitment</h2>
                <p>
                  We encourage respectful participation, responsible
                  information-sharing, and the use of credible sources.
                  EduFinance Hub is intended for educational and
                  informational purposes.
                </p>
              </div>
            </>
          )}

          {page === 'My Profile' && (
            <>
              <div className="page-heading">
                <div><h1>My Profile</h1><p>Your community account and contributions.</p></div>
              </div>

              <div className="profile-card">
                <div className="avatar large">{(profile?.full_name || guestName || 'G').slice(0, 1).toUpperCase()}</div>
                <h2>{profile?.full_name || (guestMode ? guestName : 'Guest visitor')}</h2>
                <p>{profile?.role || (guestMode ? 'Guest participant' : 'Sign in to view your profile')}</p>

                {session ? (
                  <span className="pill">Signed in</span>
                ) : (
                  <button className="btn primary" onClick={() => setGuestOpen(true)}>Discuss as Guest</button>
                )}
              </div>

              <h2 className="section-heading">Your discussions</h2>

              {posts.filter(p =>
                session
                  ? p.author_id === session.user.id
                  : guestMode && p.guest_name === guestName
              ).map(p => (
                <PostCard
                  key={p.id}
                  p={p}
                  comments={comments}
                  commentDrafts={commentDrafts}
                  setCommentDrafts={setCommentDrafts}
                  like={like}
                  likedPosts={likedPosts}
                  addComment={addComment}
                  guestMode={guestMode}
                  session={session}
                />
              ))}
            </>
          )}
        </main>
      </div>

      <footer>© 2026 EduFinance Hub · Educational Finance Discussion Community</footer>

      {notice && <div className="toast">{notice}</div>}

      {guestOpen && (
        <div className="overlay" onMouseDown={e => e.target === e.currentTarget && setGuestOpen(false)}>
          <form className="modal" onSubmit={enterGuestMode}>
            <button type="button" className="close" onClick={() => setGuestOpen(false)}><X/></button>
            <h2>Discuss as Guest</h2>
            <p className="modal-sub">Choose a display name to join the educational finance discussion community. No account required.</p>

            <label>
              Display name
              <input
                required
                minLength="2"
                maxLength="40"
                value={guestName}
                onChange={e => setGuestName(e.target.value)}
                placeholder="Enter your display name"
              />
            </label>

            <button className="btn primary full">Continue as Guest</button>

            <p className="switch-auth">
              Already have an account?{' '}
              <button type="button" onClick={() => {
                setGuestOpen(false);
                setAuthMode('signin');
                setAuthOpen(true);
              }}>Sign in</button>
            </p>
          </form>
        </div>
      )}

      {authOpen && (
        <div className="overlay" onMouseDown={e => e.target === e.currentTarget && setAuthOpen(false)}>
          <form className="modal" onSubmit={authenticate}>
            <button type="button" className="close" onClick={() => setAuthOpen(false)}><X/></button>

            <h2>
              {authMode === 'signin' ? 'Welcome back' :
               authMode === 'signup' ? 'Join EduFinance Hub' :
               authMode === 'forgot' ? 'Reset your password' : 'Create a new password'}
            </h2>

            <p className="modal-sub">Connect with the educational finance community.</p>

            {authMode === 'signup' && (
              <>
                <label>Full name
                  <input required value={name} onChange={e => setName(e.target.value)} placeholder="Your name"/>
                </label>

                <label>Your role
                  <select value={role} onChange={e => setRole(e.target.value)}>
                    {categories.slice(1).map(c => <option key={c}>{c}</option>)}
                  </select>
                </label>
              </>
            )}

            <label>Email address
              <input name="email" type="email" required placeholder="you@example.com"/>
            </label>

            {authMode !== 'forgot' && (
              <label>
                {authMode === 'update' ? 'New password' : 'Password'}
                <input name="password" type="password" minLength="6" required placeholder="At least 6 characters"/>
              </label>
            )}

            {authMode === 'signin' && (
              <p className="switch-auth">
                <button type="button" onClick={() => setAuthMode('forgot')}>Forgot Password?</button>
              </p>
            )}

            <button className="btn primary full" disabled={busy}>
              {busy ? <LoaderCircle className="spin"/> :
                authMode === 'signin' ? 'Sign in' :
                authMode === 'signup' ? 'Create account' :
                authMode === 'forgot' ? 'Send recovery email' : 'Update password'}
            </button>

            <p className="switch-auth">
              {authMode === 'signin' ? "Don't have an account?" : 'Already registered?'}{' '}
              <button type="button" onClick={() => setAuthMode(authMode === 'signin' ? 'signup' : 'signin')}>
                {authMode === 'signin' ? 'Create account' : 'Sign in'}
              </button>
            </p>
          </form>
        </div>
      )}

      {postOpen && (
        <div className="overlay" onMouseDown={e => e.target === e.currentTarget && setPostOpen(false)}>
          <form className="modal" onSubmit={publish}>
            <button type="button" className="close" onClick={() => setPostOpen(false)}><X/></button>

            <h2>Create a discussion</h2>

            <p className="modal-sub">
              {session ? 'Share a question, insight, or opinion.' :
               guestMode ? `Posting as ${guestName}.` :
               'Choose guest participation or sign in to publish.'}
            </p>

            <label>Post title
              <input required minLength="3" maxLength="120" value={title} onChange={e => setTitle(e.target.value)} placeholder="What would you like to discuss?"/>
            </label>

            <label>Category
              <select value={category} onChange={e => setCategory(e.target.value)}>
                {categories.slice(1).map(c => <option key={c}>{c}</option>)}
              </select>
            </label>

            <label>Your discussion
              <textarea required minLength="3" maxLength="3000" rows="5" value={body} onChange={e => setBody(e.target.value)} placeholder="Share your thoughts..."/>
            </label>

            {!session && !guestMode && (
              <button type="button" className="btn outline full" onClick={() => {
                setPostOpen(false);
                setGuestOpen(true);
              }}>
                Continue as Guest
              </button>
            )}

            <button className="btn primary full" disabled={busy}>
              {busy ? 'Publishing...' : 'Publish post'}
            </button>
          </form>
        </div>
      )}

      {article && (
        <div className="overlay" onMouseDown={e => e.target === e.currentTarget && setArticle(null)}>
          <div className="modal">
            <button className="close" onClick={() => setArticle(null)}><X/></button>
            <h2>{article[0]}</h2>
            <p className="article-detail">{article[1]}</p>
            <button className="btn primary" onClick={() => setArticle(null)}>Close article</button>
          </div>
        </div>
      )}

      {!configured && (
        <div className="setup-warning">
          <b>Setup required:</b> Connect your Supabase project to enable accounts and shared posts. Follow the README included with this project.
        </div>
      )}
    </div>
  );
}
