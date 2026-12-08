import React, { useEffect, useMemo, useState } from 'react';
import { supabase, configured } from './supabase';
import { BookOpen, GraduationCap, LayoutDashboard, MessageSquare, TrendingUp, Library, Info, Plus, Search, LogIn, LogOut, Heart, MessageCircle, Menu, X, UserRound, Send, LoaderCircle } from 'lucide-react';

const categories = ['All', 'Students', 'Educators', 'Finance Professionals'];
const starterArticles = [
  ['Understanding the Cost of Higher Education','STUDENT FINANCE','Tuition is only one part of the cost of higher education. Consider books, transportation, meals, devices, and other living expenses when preparing a realistic study budget.'],
  ['The Importance of Financial Literacy in Schools','FINANCIAL LITERACY','Budgeting, saving, spending, and responsible borrowing are practical skills. Schools can help learners build confidence through classroom activities and real-life examples.'],
  ['Scholarships and Access to Education','EDUCATION FUNDING','Scholarships and grants can reduce financial barriers. Applicants should review eligibility, deadlines, required documents, and whether support includes living expenses.'],
  ['Technology and the Future of Education Finance','FINANCIAL TRENDS','Digital tools may improve payment processing, budgeting, and financial reporting. Accessibility, privacy, and security remain important considerations.']
];

export default function App() {
  const [session,setSession] = useState(null), [profile,setProfile] = useState(null);
  const [posts,setPosts] = useState([]), [page,setPage] = useState('Dashboard');
  const [filter,setFilter] = useState('All'), [search,setSearch] = useState('');
  const [authOpen,setAuthOpen] = useState(false), [postOpen,setPostOpen] = useState(false);
  const [authMode,setAuthMode] = useState('signin'), [busy,setBusy] = useState(false), [notice,setNotice] = useState('');
  const [title,setTitle] = useState(''), [body,setBody] = useState(''), [category,setCategory] = useState('Students');
  const [commentDrafts,setCommentDrafts] = useState({}), [comments,setComments] = useState({});
  const [mobileNav,setMobileNav] = useState(false);
  const [article,setArticle] = useState(null);
  const [name,setName] = useState(''), [role,setRole] = useState('Students');

  const notify = (msg) => { setNotice(msg); window.setTimeout(()=>setNotice(''),4000); };
  useEffect(() => {
    if (!configured) return;
    supabase.auth.getSession().then(({data})=>setSession(data.session));
const {data:{subscription}} = supabase.auth.onAuthStateChange((event,s)=>{
  setSession(s);

  if (event === 'PASSWORD_RECOVERY') {
    setAuthMode('update');
    setAuthOpen(true);
  }
});    return () => subscription.unsubscribe();
  },[]);
  useEffect(() => {
    if (!session || !configured) { setProfile(null); return; }
    let alive=true;
    supabase.from('profiles').select('*').eq('id',session.user.id).maybeSingle().then(({data})=>{
      if(alive){setProfile(data); if(data){setName(data.full_name||'');setRole(data.role||'Students');}}
    });
    return ()=>{alive=false};
  },[session]);
  const loadPosts = async () => {
    if(!configured) return;
   const {data,error}=await supabase.from('posts').select('id,title,body,category,created_at,author_id,profiles!posts_author_id_fkey(full_name,role)').order('created_at',{ascending:false}).limit(100);
    if(error){notify(error.message);return;}
    setPosts(data||[]);
  };
  useEffect(() => {
  if (!configured || posts.length === 0) return;

  let alive = true;

  supabase
    .from('comments')
    .select('id,post_id,body,created_at,profiles!comments_author_id_fkey(full_name)')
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
  const filtered=useMemo(()=>posts.filter(p=>(filter==='All'||p.category===filter)&&(`${p.title} ${p.body} ${p.profiles?.full_name||''}`).toLowerCase().includes(search.toLowerCase())),[posts,filter,search]);
  const signOut=async()=>{await supabase.auth.signOut();setPage('Dashboard');notify('Signed out.');};

const authenticate = async (e) => {
  e.preventDefault();

  if (!configured) {
    notify('Connect Supabase first using the setup guide.');
    return;
  }

  setBusy(true);

  try {
    const email = e.target.email?.value;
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
      notify('Your password has been updated. You can sign in.');
      return;
    }

    if (authMode === 'signup') {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: name, role } }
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

    setAuthOpen(false);
  } catch (err) {
    notify(err.message);
  } finally {
    setBusy(false);
  }
};
    e.preventDefault(); if(!configured){notify('Connect Supabase first using the setup guide.');return;}
    setBusy(true);
    try{
      if(authMode==='signup'){
        const {data,error}=await supabase.auth.signUp({email:e.target.email.value,password:e.target.password.value,options:{data:{full_name:name,role}}});
        if(error) throw error;
        if(data.session){await supabase.from('profiles').upsert({id:data.user.id,full_name:name,role});}
        else notify('Check your email to confirm your account, then sign in.');
      }else{
        const {error}=await supabase.auth.signInWithPassword({email:e.target.email.value,password:e.target.password.value});if(error)throw error;
      }
      setAuthOpen(false);
    }catch(err){notify(err.message)}
    finally{setBusy(false)}
  };
  const publish=async(e)=>{
    e.preventDefault();if(!session){setAuthOpen(true);notify('Sign in to publish a discussion.');return;}
    setBusy(true);
    const {error}=await supabase.from('posts').insert({title:title.trim(),body:body.trim(),category,author_id:session.user.id});
    setBusy(false);if(error){notify(error.message);return;}
    setTitle('');setBody('');setPostOpen(false);await loadPosts();setPage('Discussions');notify('Your discussion has been published.');
  };
  const like=async(postId)=>{
    if(!session){setAuthOpen(true);notify('Sign in to like a post.');return;}
    const {error}=await supabase.from('likes').upsert({post_id:postId,user_id:session.user.id},{onConflict:'post_id,user_id'});
    if(error)notify(error.message);else notify('Post liked.');
  };
  const addComment=async(e,postId)=>{
    e.preventDefault();if(!session){setAuthOpen(true);notify('Sign in to comment.');return;}
    const value=commentDrafts[postId]?.trim();if(!value)return;
    const {error}=await supabase.from('comments').insert({post_id:postId,body:value,author_id:session.user.id});
    if(error){notify(error.message);return;}
    setCommentDrafts(v=>({...v,[postId]:''}));
    const {data}=await supabase.from('comments').select('id,post_id,body,created_at,profiles(full_name)').eq('post_id',postId).order('created_at');
    setComments(v=>({...v,[postId]:data||[]}));
  };
  const nav=[['Dashboard',LayoutDashboard],['Discussions',MessageSquare],['Articles',BookOpen],['Future Trends',TrendingUp],['Resources',Library],['About Us',Info]];
  const PostCard=({p})=><article className="post">
    <div className="post-author"><div className="avatar">{(p.profiles?.full_name||'U').slice(0,1).toUpperCase()}</div><div><b>{p.profiles?.full_name||'Community member'}</b><small>{p.category} · {new Date(p.created_at).toLocaleDateString()}</small></div><span className="pill">{p.category}</span></div>
    <h3>{p.title}</h3><p className="post-body">{p.body}</p>
    <div className="post-actions"><button onClick={()=>like(p.id)}><Heart size={16}/> Like</button><span><MessageCircle size={16}/> {(comments[p.id]||[]).length} comments</span></div>
    <div className="comment-list">{(comments[p.id]||[]).map(c=><div className="comment" key={c.id}><b>{c.profiles?.full_name||'Member'}:</b> {c.body}</div>)}</div>
    <form className="comment-form" onSubmit={e=>addComment(e,p.id)}><input value={commentDrafts[p.id]||''} onChange={e=>setCommentDrafts(v=>({...v,[p.id]:e.target.value}))} placeholder="Write a comment..." maxLength="500"/><button aria-label="Send comment"><Send size={16}/></button></form>
  </article>;

  const Dashboard=()=> <><section className="hero"><span className="eyebrow">WELCOME TO THE COMMUNITY</span><h1>Empowering Education Through Financial Knowledge.</h1><p>Discover insights, exchange ideas, and connect with students, educators, and finance professionals.</p><div className="hero-actions"><button className="btn light" onClick={()=>setPage('Discussions')}>Explore discussions</button><button className="btn outline" onClick={()=>setPostOpen(true)}>＋ Create a post</button></div></section>
    <div className="stats"><div><strong>{posts.length}</strong><span>Community posts</span></div><div><strong>3</strong><span>Community groups</span></div><div><strong>24/7</strong><span>Knowledge sharing</span></div></div>
    <div className="section-heading"><h2>Latest Discussions</h2><button className="text-btn" onClick={()=>setPage('Discussions')}>View all →</button></div>
    {posts.slice(0,3).map(p=><PostCard p={p} key={p.id}/>)}{posts.length===0&&<Empty text="No discussions yet. Be the first to start a conversation."/>}
    <div className="community-grid">{[['🎓','Students','Share experiences and financial challenges.'],['📚','Educators','Share research and educational insights.'],['📊','Finance Professionals','Discuss funding and financial strategies.']].map(x=><div className="community-card" key={x[1]}><span>{x[0]}</span><b>{x[1]}</b><p>{x[2]}</p></div>)}</div>
  </>;
  const Empty=({text})=><div className="empty">{text}</div>;
  return <div className="app-shell">
    <header className="topbar"><button className="mobile-menu" onClick={()=>setMobileNav(!mobileNav)}><Menu/></button><div className="brand-mark">E</div><div className="brand"><b>EduFinance <span>Hub</span></b><small>Knowledge · Community · Opportunity</small></div><div className="top-spacer"/><span className="demo-label">EDUCATIONAL FINANCE COMMUNITY</span>{session?<button className="account-btn" onClick={signOut}><LogOut size={16}/> Sign out</button>:<button className="account-btn" onClick={()=>setAuthOpen(true)}><LogIn size={16}/> Sign in / Join</button>}</header>
    <div className="layout"><aside className={`sidebar ${mobileNav?'open':''}`}><div className="side-label">MAIN MENU</div>{nav.map(([n,Icon])=><button key={n} className={`nav-item ${page===n?'selected':''}`} onClick={()=>{setPage(n);setMobileNav(false)}}><Icon size={18}/>{n}</button>)}<div className="side-label account-label">YOUR ACCOUNT</div><button className={`nav-item ${page==='My Profile'?'selected':''}`} onClick={()=>{setPage('My Profile');setMobileNav(false)}}><UserRound size={18}/>My Profile</button><button className="nav-item" onClick={()=>setPostOpen(true)}><Plus size={18}/>Create a Post</button><div className="sidebar-note"><b>Share knowledge.</b><p>Your ideas can help shape the future of education finance.</p></div></aside>
    <main className="content">
      {page==='Dashboard'&&<Dashboard/>}
      {page==='Discussions'&&<><div className="page-heading"><div><h1>Community Discussions</h1><p>Share questions, ideas, and experiences.</p></div><button className="btn primary" onClick={()=>setPostOpen(true)}><Plus size={16}/> New post</button></div><div className="search-box"><Search size={17}/><input placeholder="Search discussions and topics..." value={search} onChange={e=>setSearch(e.target.value)}/></div><div className="filters">{categories.map(c=><button className={filter===c?'active':''} key={c} onClick={()=>setFilter(c)}>{c}</button>)}</div>{filtered.map(p=><PostCard p={p} key={p.id}/>)}{filtered.length===0&&<Empty text="No discussions found. Try another search or create a post."/>}</>}
      {page==='Articles'&&<><div className="page-heading"><div><h1>Educational Finance Articles</h1><p>Topics that encourage financial literacy and better education decisions.</p></div></div><div className="article-grid">{starterArticles.map(([t,tag,desc])=><article className="article-card" key={t}><div className="article-art"><BookOpen size={30}/></div><div className="article-content"><span className="pill">{tag}</span><h3>{t}</h3><p>{desc}</p><button className="text-btn" onClick={()=>setArticle([t,desc])}>Read article →</button></div></article>)}</div></>}
      {page==='Future Trends'&&<><div className="page-heading"><div><h1>Future Trends in Educational Finance</h1><p>Topics for community exploration and discussion.</p></div></div><div className="topic-list">{[['🤖','Artificial Intelligence in Financial Management','How might AI support budgeting, financial planning, and education administration?'],['💳','Digital Payments in Education','Explore digital payment systems for tuition and school expenses.'],['🌱','Sustainable Education Funding','Discuss long-term funding models and responsible resource management.'],['🌍','Equal Access to Educational Opportunities','Consider ways to make education financially accessible to more learners.']].map(x=><div className="topic-card" key={x[1]}><span>{x[0]}</span><div><h3>{x[1]}</h3><p>{x[2]}</p></div></div>)}</div><button className="btn primary" onClick={()=>setPage('Discussions')}>Discuss these trends</button></>}
      {page==='Resources'&&<><div className="page-heading"><div><h1>Educational Finance Resources</h1><p>Helpful topics and learning activities for the community.</p></div></div><div className="resource-card">{[['Personal budgeting','List income, identify expenses, and create a realistic budget.'],['Scholarship preparation','Explore eligibility, application requirements, and deadlines.'],['Financial literacy','Understand saving, spending, borrowing, and responsible money management.'],['Education funding research','Investigate funding models, grants, and education policies.']].map(x=><div key={x[0]}><h3>{x[0]}</h3><p>{x[1]}</p></div>)}</div></>}
      {page==='About Us'&&<><section className="hero"><h1>Knowledge connects us.</h1><p>EduFinance Hub is a community platform designed to encourage ongoing conversations about educational finance.</p></section><div className="resource-card"><h3>Our Mission</h3><p>To provide a space where students, educators, and finance professionals can exchange knowledge, share articles, discuss financial challenges, and explore future trends in educational finance.</p><h3>Our Vision</h3><p>A community where financial knowledge supports informed decisions and contributes to accessible, sustainable education.</p><h3>Our Community</h3><p>Students sharing experiences · Educators contributing insights · Finance professionals discussing financial strategies and trends.</p></div></>}
      {page==='My Profile'&&<><div className="page-heading"><div><h1>My Profile</h1><p>Your community account and contributions.</p></div></div><div className="profile-card"><div className="avatar large">{(profile?.full_name||'G').slice(0,1).toUpperCase()}</div><h2>{profile?.full_name||'Guest visitor'}</h2><p>{profile?.role||'Sign in to view your profile'}</p>{session?<span className="pill">Signed in</span>:<button className="btn primary" onClick={()=>setAuthOpen(true)}>Sign in / Join</button>}</div><h2 className="section-heading">Your discussions</h2>{posts.filter(p=>p.author_id===session?.user?.id).map(p=><PostCard p={p} key={p.id}/>)}{session&&posts.every(p=>p.author_id!==session.user.id)&&<Empty text="You have not published any discussions yet."/>}</>}
    </main></div>
    <footer>© 2026 EduFinance Hub · Educational Finance Discussion Community</footer>
    {notice&&<div className="toast">{notice}</div>}
    {authOpen&&<div className="overlay" onMouseDown={e=>e.target===e.currentTarget&&setAuthOpen(false)}><form className="modal" onSubmit={authenticate}><button type="button" className="close" onClick={()=>setAuthOpen(false)}><X/></button><h2>
  {authMode === 'signin' ? 'Welcome back' :
   authMode === 'signup' ? 'Join EduFinance Hub' :
   authMode === 'forgot' ? 'Reset your password' :
   'Create a new password'}
</h2><p className="modal-sub">Connect with the educational finance community.</p>{authMode==='signup'&&<><label>Full name<input required value={name} onChange={e=>setName(e.target.value)} placeholder="Your name"/></label><label>Your role<select value={role} onChange={e=>setRole(e.target.value)}>{categories.slice(1).map(c=><option key={c}>{c}</option>)}</select></label></>}<label>Email address<input name="email" type="email" required placeholder="you@example.com"/></label>{authMode !== 'forgot' && (
  <label>
    {authMode === 'update' ? 'New password' : 'Password'}
    <input
      name="password"
      type="password"
      minLength="6"
      required
      placeholder="At least 6 characters"
    />
  </label>
)}{authMode === 'signin' && (
  <p className="switch-auth">
    <button type="button" onClick={() => setAuthMode('forgot')}>
      Forgot Password?
    </button>
  </p>
)}<button className="btn primary full" disabled={busy}>{busy?<LoaderCircle className="spin"/>:authMode === 'signin' ? 'Sign in' :
authMode === 'signup' ? 'Create account' :
authMode === 'forgot' ? 'Send recovery email' :
'Update password'}</button><p className="switch-auth">{authMode==='signin'?"Don't have an account?":"Already registered?"} <button type="button" onClick={()=>setAuthMode(authMode==='signin'?'signup':'signin')}>{authMode==='signin'?'Create account':'Sign in'}</button></p></form></div>}
    {postOpen&&<div className="overlay" onMouseDown={e=>e.target===e.currentTarget&&setPostOpen(false)}><form className="modal" onSubmit={publish}><button type="button" className="close" onClick={()=>setPostOpen(false)}><X/></button><h2>Create a discussion</h2><p className="modal-sub">Share a question, insight, or opinion.</p><label>Post title<input required maxLength="120" value={title} onChange={e=>setTitle(e.target.value)} placeholder="What would you like to discuss?"/></label><label>Category<select value={category} onChange={e=>setCategory(e.target.value)}>{categories.slice(1).map(c=><option key={c}>{c}</option>)}</select></label><label>Your discussion<textarea required maxLength="3000" rows="5" value={body} onChange={e=>setBody(e.target.value)} placeholder="Share your thoughts..."/></label><button className="btn primary full" disabled={busy}>{busy?'Publishing...':'Publish post'}</button></form></div>}
    {article&&<div className="overlay" onMouseDown={e=>e.target===e.currentTarget&&setArticle(null)}><div className="modal"><button className="close" onClick={()=>setArticle(null)}><X/></button><h2>{article[0]}</h2><p className="article-detail">{article[1]}</p><button className="btn primary" onClick={()=>setArticle(null)}>Close article</button></div></div>}
    {!configured&&<div className="setup-warning"><b>Setup required:</b> Connect your Supabase project to enable accounts and shared posts. Follow the README included with this project.</div>}
  </div>;
}
