//! One thread that does the app's file work, one job at a time and in the order it was asked for.
//! The world usually lives on a USB stick, where a save can take a good part of a second. On the
//! window's own thread that would freeze the window each time.

use std::sync::Mutex;
use std::sync::mpsc::{Sender, channel};
use std::time::Duration;

type Job = Box<dyn FnOnce() + Send>;

pub struct Worker {
    jobs: Mutex<Sender<Job>>,
}

impl Worker {
    pub fn new() -> Worker {
        let (jobs, queue) = channel::<Job>();
        std::thread::spawn(move || {
            for job in queue {
                // One failed job must not stop every save after it.
                let _ = std::panic::catch_unwind(std::panic::AssertUnwindSafe(job));
            }
        });
        Worker { jobs: Mutex::new(jobs) }
    }

    pub fn run(&self, job: impl FnOnce() + Send + 'static) {
        let _ = self.jobs.lock().unwrap_or_else(|e| e.into_inner()).send(Box::new(job));
    }

    /// Wait until everything asked for so far is done, but never longer than `most`.
    pub fn finish(&self, most: Duration) {
        let (done, wait) = channel();
        self.run(move || { let _ = done.send(()); });
        let _ = wait.recv_timeout(most);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::Arc;

    #[test]
    fn jobs_run_in_order_and_closing_waits_for_them() {
        let worker = Worker::new();
        let seen = Arc::new(Mutex::new(vec![]));
        for i in 0..20 {
            let seen = seen.clone();
            worker.run(move || {
                if i == 0 { std::thread::sleep(Duration::from_millis(50)); }
                seen.lock().unwrap().push(i);
            });
        }
        worker.finish(Duration::from_secs(5));
        assert_eq!(*seen.lock().unwrap(), (0..20).collect::<Vec<_>>());
    }

    #[test]
    fn a_failed_job_does_not_stop_the_next() {
        let worker = Worker::new();
        worker.run(|| panic!("a job that fails"));
        let (done, wait) = channel();
        worker.run(move || done.send(()).unwrap());
        assert!(wait.recv_timeout(Duration::from_secs(5)).is_ok());
    }
}
