
// OST2: "My Enrolled Courses" / "Discover New Courses" next to the course title in the
// learning and discussions headers, as Teak's indigo header fork showed them. The brand
// styles `.nav-course` only under the fork's `header.customise` class, so the same rules
// are repeated here for the stock header.
const ost2CourseNavCss = { __html: '#root header.learning-header .course-title-lockup .ost2-course-nav{display:none;}'
  + '@media (min-width:992px){ #root header.learning-header .course-title-lockup .ost2-course-nav{display:flex;margin-left:16px;}}'
  + '#root header.learning-header .course-title-lockup .nav-course a{font-size:14px;font-weight:500;line-height:22px;padding:20px 0;color:#374151;margin:0 16px 0 0;display:block;border-bottom:2px solid transparent;white-space:nowrap;}'
  + '#root header.learning-header .course-title-lockup .nav-course a:hover{color:var(--pgn-color-text-base);text-decoration:none;border-bottom:2px solid var(--pgn-color-primary-base);}'
  + '[data-paragon-theme-variant="dark"] #root header.learning-header .course-title-lockup .nav-course a{color:var(--pgn-color-text-base);}'
  + '[data-paragon-theme-variant="dark"] #root header.learning-header .course-title-lockup .nav-course a:hover{border-bottom-color:var(--pgn-color-text-base);}' };

const OST2CourseNavLinks = () => {
  const lmsBaseUrl = getConfig().LMS_BASE_URL;
  return (
    <div className="ost2-course-nav">
      <style dangerouslySetInnerHTML={ost2CourseNavCss} />
      <div className="nav-course"><a href={`${lmsBaseUrl}/dashboard`}>My Enrolled Courses</a></div>
      <div className="nav-course"><a href={`${lmsBaseUrl}/courses`}>Discover New Courses</a></div>
    </div>
  );
};
